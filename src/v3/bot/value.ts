import { cashRate, cashWorth, RATES, spendWorth, yearsLeft } from '#src/v3/bot/cash';
import { drawValue, driverTotal } from '#src/v3/bot/drivers';
import { perBoard } from '#src/v3/bot/memo';
import { reserveOf } from '#src/v3/bot/reserve';
import { sidesValue } from '#src/v3/bot/sides';
import { companyOf, isCompany } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { directPrice } from '#src/v3/direct';
import { sectionOf } from '#src/v3/effects';
import { stepBlock } from '#src/v3/growth';
import { newHolding } from '#src/v3/holding';
import {
  cashFlowOf,
  hasReward,
  hasRoom,
  hasSide,
  hasSkill,
  interestDue,
  mayAcquire,
  milestoneMet,
  purchasePrice,
  reinvestCost,
  skillIncome,
  stageOf,
  terminalValue,
  totalDebt,
  traitIncome,
} from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import type { DirectSection, Holding, Player, Table } from '#src/v3/types';

/** What an unlocked reward is taken to be worth for each year it can still be used in. */
const REWARD_VALUE = 4;
/** How much worse than losing cash it is not to be able to pay at the settlement. */
const SHORTFALL_COST = 2;

/**
 * How much of a purchase's surplus counts before it is made: right after an exit, with this
 * year's acquire action, and then with that of each later year. Later ones count for less, so
 * that the best purchase is made as soon as it can be, and one that is let slip is a loss.
 */
const AT_ONCE = 0.9;
const THIS_YEAR = 0.8;
const NEXT_YEAR = 0.6;
const EACH_YEAR_ON = 0.8;
/** What is left of that for a card that cannot be paid for yet, or with no room for it. */
const OUT_OF_REACH = 0.5;
const NO_ROOM = 0.4;

/** Cards the player could see before the move being weighed; null when all may be read. */
export type Known = ReadonlySet<string> | null;

/** The table as it would look with this player holding the given companies instead. */
function tableWith(state: GameState, index: number, holdings: Holding[]): Table {
  const players = state.players.map((player, at) =>
    at === index ? { ...player, holdings } : player
  );
  return { ...state, players };
}

/** One more settlement's wear on a company: decline, patents, brand. */
function ageOneYear(seat: Player, holding: Holding): void {
  const { industry } = companyOf(holding.cardId);
  const cashFlow = cashFlowOf(seat, holding);
  const floor = hasSkill(seat, holding, 'longtail') ? 5 : 0;
  if (stageOf(holding) === 'D' && !holding.restructured && cashFlow > floor)
    holding.impairment += 1;
  const research = seat.holdings.some(
    other => other !== holding && companyOf(other.cardId).provides.includes('rnd')
  );
  if (industry === 'H' && holding.patents > 0 && !research) holding.patents -= 1;
  holding.age += 1;
  if (industry === 'C' && holding.age % 3 === 0 && holding.brandMarkers < 2) {
    holding.brandMarkers += 1;
    holding.efficiency += 1;
  }
  holding.stepsThisYear = 0;
}

/**
 * The cash a company brings from here to the end, each year's at what cash is worth then,
 * plus the terminal value that is the score itself, with the rest of the portfolio held as it is. With `grow` it is reinvested in every year.
 */
function project(
  state: GameState,
  index: number,
  holdings: Holding[],
  at: number,
  grow: boolean
): number {
  const copies = holdings.map(holding => ({ ...holding }));
  const table = tableWith(state, index, copies);
  const seat = table.players[index] as Player;
  const holding = copies[at];
  const years = yearsLeft(state);
  let value = 0;
  for (let year = 1; year <= years; year++) {
    let cash =
      cashFlowOf(seat, holding) +
      skillIncome(table, seat, holding) +
      traitIncome(table, index, holding);
    if (grow && stepBlock(seat, holding) === null) {
      cash -= reinvestCost(table, seat, holding);
      holding.growth += 1;
      holding.freeReinvest = false;
    }
    value += cash * RATES[years - year];
    ageOneYear(seat, holding);
  }
  const bonus = hasSide(seat, 'LONG') && holding.age >= 4 ? P.LONG_PTS : 0;
  return value + terminalValue(table, seat, holding).value + bonus;
}

/** What the companies are worth to this player together, each grown or not as pays best. */
export function portfolioValue(
  state: GameState,
  index: number,
  holdings: Holding[]
): number {
  return holdings.reduce((sum, holding, at) => {
    const kept = project(state, index, holdings, at, false);
    const young = stageOf(holding) !== 'D' && stepBlock(state.players[index], holding) !== 'full';
    const grown = young ? project(state, index, holdings, at, true) : kept;
    return sum + Math.max(kept, grown);
  }, 0);
}

/** What adding the company as it stands would be worth to the player, before paying for it. */
export function addedValue(
  state: GameState,
  index: number,
  holding: Holding,
  base = portfolioValue(state, index, state.players[index].holdings)
): number {
  const { holdings } = state.players[index];
  return portfolioValue(state, index, [...holdings, holding]) - base;
}

/** What buying the card from hand would be worth to the player, before paying for it. */
export function buyValue(
  state: GameState,
  index: number,
  cardId: string,
  base?: number
): number {
  return perBoard(state, `buy ${index} ${cardId}`, () =>
    addedValue(state, index, newHolding(cardId), base)
  );
}

/** Whether the player can still buy a company this year. */
function mayBuyNow(state: GameState, index: number): boolean {
  const { usedSlots } = state.players[index];
  return (
    state.phase !== 'settlement' &&
    !usedSlots.includes('acquire') &&
    usedSlots.length < P.NACT
  );
}

function afterExit(state: GameState, index: number): boolean {
  return state.turn?.playerIndex === index && state.turn.freeAcquire;
}

/** A company within sight, what it is worth above its price and what stands in the way. */
type Prospect = { surplus: number; possible: boolean };

function prospect(
  state: GameState,
  index: number,
  cardId: string,
  price: number,
  base: number
): Prospect {
  const player = state.players[index];
  const allowed = mayAcquire(state, player, companyOf(cardId));
  const affordable = price <= player.cash;
  const worth = buyValue(state, index, cardId, base) - spendWorth(state, index, price);
  const share = (affordable && allowed ? 1 : OUT_OF_REACH) * (hasRoom(player) ? 1 : NO_ROOM);
  return {
    surplus: Math.max(0, worth) * share,
    possible: affordable && allowed && hasRoom(player),
  };
}

/** Cards a philosophy rules out for good. */
function banned(player: Player, cardId: string): boolean {
  const { stage } = companyOf(cardId);
  return (stage === 'D' && hasSide(player, 'G')) || (stage === 'S' && hasSide(player, 'V'));
}

function handProspects(state: GameState, index: number, base: number): Prospect[] {
  const player = state.players[index];
  return player.hand
    .filter(cardId => isCompany(cardId) && !banned(player, cardId))
    .map(cardId =>
      prospect(state, index, cardId, purchasePrice(state, player, companyOf(cardId)), base)
    );
}

/** The sections this player could buy from on the spot. */
function openSections(state: GameState, index: number): DirectSection[] {
  const player = state.players[index];
  if (afterExit(state, index) && !hasReward(player, 'rotation')) return [];
  return hasReward(player, 'premium') ? ['flagships', 'companies'] : ['flagships'];
}

/** The best purchase the market offers on the spot, if it offers any. */
function directProspects(
  state: GameState,
  index: number,
  base: number,
  known: Known
): Prospect[] {
  const player = state.players[index];
  const all = openSections(state, index).flatMap(section =>
    sectionOf(state, section).flatMap(cardId =>
      cardId === null || (known && !known.has(cardId))
        ? []
        : [prospect(state, index, cardId, directPrice(state, player, section, cardId), base)]
    )
  );
  return all.sort((a, b) => b.surplus - a.surplus).slice(0, 1);
}

/** The share of each purchase still to be made at once, and of each in a later year. */
function openings(state: GameState, index: number): { now: number[]; later: number[] } {
  const years = Math.max(0, yearsLeft(state) - (state.phase === 'settlement' ? 0 : 1));
  return {
    now: [
      ...(afterExit(state, index) ? [AT_ONCE] : []),
      ...(mayBuyNow(state, index) ? [THIS_YEAR] : []),
    ],
    later: Array.from({ length: years }, (_, year) => NEXT_YEAR * EACH_YEAR_ON ** year),
  };
}

/**
 * The promise of the companies within reach. The best of those that can be bought now take
 * the purchases that can be made now; the rest wait for a later year's, while there are any.
 */
function promised(state: GameState, index: number, prospects: Prospect[]): number {
  const { now, later } = openings(state, index);
  const sorted = [...prospects].sort((a, b) => b.surplus - a.surplus);
  const first = sorted.filter(({ possible }) => possible).slice(0, now.length);
  const rest = sorted.filter(each => !first.includes(each));
  const add = (list: Prospect[], shares: number[]): number =>
    list
      .slice(0, shares.length)
      .reduce((sum, { surplus }, at) => sum + surplus * shares[at], 0);
  return add(first, now) + add(rest, later);
}

/** What each card in the player's hand is taken to be worth, in the order they are held. */
export function handValues(
  state: GameState,
  index: number,
  base = portfolioValue(state, index, state.players[index].holdings)
): number[] {
  const player = state.players[index];
  return player.hand.map(cardId => {
    if (!isCompany(cardId)) return driverTotal(state, index, [cardId], null);
    if (banned(player, cardId)) return 0;
    const price = purchasePrice(state, player, companyOf(cardId));
    return promised(state, index, [prospect(state, index, cardId, price, base)]);
  });
}

function sumOfRates(years: number): number {
  return RATES.slice(0, years).reduce((sum, rate) => sum + rate, 0);
}

function orderCost(state: GameState, player: Player): number {
  const orders = player.holdings.reduce(
    (count, holding) => count + Object.keys(holding.orders).length,
    0
  );
  const fee = P.OUT_FEE * (hasSide(player, 'DIV') ? 2 : 1);
  return orders * fee * sumOfRates(yearsLeft(state));
}

/** Cards a player has drawn and not yet chosen among count as so many unseen ones. */
function pendingDraws(state: GameState, index: number): number {
  const [decision] = state.pending;
  return decision?.kind === 'keep' && decision.playerIndex === index
    ? decision.keep * drawValue(state)
    : 0;
}

/** The rewards the player has or would unlock by ending the turn as things stand. */
function rewardValue(state: GameState, index: number): number {
  const { milestones } = state.players[index];
  const unlocked = state.milestoneRow.filter(
    id => milestones.includes(id) || milestoneMet(state, index, id)
  );
  return unlocked.length * REWARD_VALUE * yearsLeft(state);
}

/** What being short of cash at this year's settlement would cost: companies have to go. */
function shortfallCost(state: GameState, index: number): number {
  if (state.phase !== 'playing') return 0;
  const missing = reserveOf(state, index) - state.players[index].cash;
  return SHORTFALL_COST * Math.max(0, missing);
}

/**
 * A computer player's estimate of the score it is heading for: what its companies will
 * still bring and score, its debts, the promise of the cards within reach, and its cash at
 * what it can still be turned into.
 */
export function standing(state: GameState, index: number, known: Known = null): number {
  const player = state.players[index];
  const base = perBoard(state, `own ${index}`, () =>
    portfolioValue(state, index, player.holdings)
  );
  const debt =
    interestDue(state, player) * sumOfRates(yearsLeft(state)) +
    P.DEBT * totalDebt(player);
  return (
    cashWorth(state, index, player.cash) -
    player.owed * cashRate(state, index) +
    base -
    debt -
    orderCost(state, player) +
    rewardValue(state, index) +
    sidesValue(state, index) +
    promised(state, index, [
      ...handProspects(state, index, base),
      ...directProspects(state, index, base, known),
    ]) +
    driverTotal(
      state,
      index,
      player.hand.filter(cardId => !isCompany(cardId)),
      known
    ) +
    pendingDraws(state, index) -
    shortfallCost(state, index)
  );
}

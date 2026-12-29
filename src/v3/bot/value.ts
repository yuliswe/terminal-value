import { cardOf, companyOf, isCompany, isReportType } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { stepBlock } from '#src/v3/growth';
import { newHolding } from '#src/v3/holding';
import {
  cashFlowOf,
  hasRoom,
  hasSide,
  hasSkill,
  interestDue,
  mayAcquire,
  purchasePrice,
  reinvestCost,
  skillIncome,
  stageOf,
  terminalValue,
  totalDebt,
  traitIncome,
} from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import type { Holding, Player, Table } from '#src/v3/types';

/** How much a computer player marks next year's cash down against this year's. */
const DISCOUNT = 0.93;
/** What a driver card in hand is taken to be worth before it is played. */
const DRIVER_VALUE = 4;
/**
 * 恶意收购 waits in hand for an industry to fall below its baseline, so it is worth more
 * than the cards still there at year end, most of which found no use.
 */
const RAID_VALUE = 7;
/** A research report pays its opener once it is played, whoever follows. */
const REPORT_VALUE = 12;

/** Years of cash flow still to come, counting this one until its settlement has paid out. */
export function yearsLeft(state: GameState): number {
  const collected = state.phase === 'settlement' || state.phase === 'finished';
  return Math.max(0, P.YEARS - state.year + (collected ? 0 : 1));
}

function annuity(years: number): number {
  let sum = 0;
  for (let t = 0; t < years; t++) sum += DISCOUNT ** t;
  return sum;
}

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
 * The discounted cash a company brings from here to the end, plus its terminal value,
 * with the rest of the portfolio held as it is. With `grow` it is reinvested in every year.
 */
function project(
  state: GameState,
  index: number,
  holdings: Holding[],
  at: number,
  grow: boolean
): number {
  const copies = structuredClone(holdings);
  const table = tableWith(state, index, copies);
  const seat = table.players[index] as Player;
  const holding = copies[at];
  const years = yearsLeft(state);
  let value = 0;
  let factor = 1;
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
    value += cash * factor;
    ageOneYear(seat, holding);
    if (year < years) factor *= DISCOUNT;
  }
  const bonus = hasSide(seat, 'LONG') && holding.age >= 4 ? P.LONG_PTS : 0;
  return value + (terminalValue(table, seat, holding).value + bonus) * factor;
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
  return addedValue(state, index, newHolding(cardId), base);
}

/** A company card in hand: worth most of its surplus if it can be bought, less if not yet. */
function handCompanyValue(
  state: GameState,
  index: number,
  cardId: string,
  base: number
): number {
  const player = state.players[index];
  const card = companyOf(cardId);
  if (yearsLeft(state) <= 1) return 0;
  if (hasSide(player, 'G') && card.stage === 'D') return 0;
  if (hasSide(player, 'V') && card.stage === 'S') return 0;
  const price = purchasePrice(state, player, card);
  const surplus = buyValue(state, index, cardId, base) - price;
  if (surplus <= 0) return 0;
  const ready =
    price <= player.cash && hasRoom(player) && mayAcquire(state, player, card);
  return surplus * (ready ? 0.8 : 0.3);
}

/** 顺势派 can never play 恶意收购. */
function handDriverValue(player: Player, cardId: string): number {
  const card = cardOf(cardId);
  if (card.kind !== 'driver') return 0;
  if (isReportType(card.type)) return REPORT_VALUE;
  if (card.type !== 'raid') return DRIVER_VALUE;
  return hasSide(player, 'MOM') ? 0 : RAID_VALUE;
}

/** What each card in the player's hand is taken to be worth, in the order they are held. */
export function handValues(
  state: GameState,
  index: number,
  base = portfolioValue(state, index, state.players[index].holdings)
): number[] {
  const player = state.players[index];
  return player.hand.map(cardId =>
    isCompany(cardId)
      ? handCompanyValue(state, index, cardId, base)
      : handDriverValue(player, cardId)
  );
}

function handValue(state: GameState, index: number, base: number): number {
  return handValues(state, index, base).reduce((sum, value) => sum + value, 0);
}

function orderCost(state: GameState, player: Player): number {
  const orders = player.holdings.reduce(
    (count, holding) => count + Object.keys(holding.orders).length,
    0
  );
  const fee = P.OUT_FEE * (hasSide(player, 'DIV') ? 2 : 1);
  return orders * fee * annuity(yearsLeft(state));
}

/** Cards a player has drawn and not yet chosen among count as so many driver cards. */
function pendingDraws(state: GameState, index: number): number {
  const [decision] = state.pending;
  return decision?.kind === 'keep' && decision.playerIndex === index
    ? decision.keep * DRIVER_VALUE
    : 0;
}

/**
 * A computer player's estimate of where it stands: cash, what its companies will still
 * bring, its debts, its milestones and the promise of the cards in its hand.
 */
export function standing(state: GameState, index: number): number {
  const player = state.players[index];
  const years = yearsLeft(state);
  const base = portfolioValue(state, index, player.holdings);
  const debt =
    interestDue(state, player) * annuity(years) +
    P.DEBT * totalDebt(player) * DISCOUNT ** Math.max(0, years - 1);
  return (
    player.cash -
    player.owed +
    base -
    debt -
    orderCost(state, player) +
    P.MSR_PTS * player.milestones.length +
    handValue(state, index, base) +
    pendingDraws(state, index)
  );
}

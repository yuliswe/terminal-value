import { offerFor, highestOffered } from '#src/v3/bot/offers';
import { followAmount, reportToOpen } from '#src/v3/bot/reports';
import { standing } from '#src/v3/bot/value';
import { P } from '#src/v3/data/params';
import { applyAction, awaitedPlayer } from '#src/v3/game';
import type { Action } from '#src/v3/game';
import { legalOptions } from '#src/v3/options';
import type { Option } from '#src/v3/options';
import { hasSide, milestoneMet, scoreOf } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import type { ActionSlot, MilestoneId } from '#src/v3/types';

/** A step has to improve the player's standing by this much to be worth taking. */
const WORTH_DOING = 0.5;
/**
 * How much of what new cards promise is counted against a report that could be opened
 * instead: many of them are never played, while the money on a report comes this year.
 */
const CARD_TRUST = 0.5;
/** Decisions of other players that a computer player thinks through before it acts. */
const ANSWERED_AT_ONCE = new Set(['bid', 'answerBid', 'takeover']);
/** Slots a player with nothing useful to do passes on, least useful first. */
const PASS_ORDER: ActionSlot[] = ['exit', 'finance', 'operate', 'acquire', 'research'];

/** Bots bid the minimum or stay out; the higher candidate bids are for people. */
function botOptions(state: GameState): Option[] {
  const options = legalOptions(state);
  const [decision] = state.pending;
  if (decision?.kind !== 'bid') return options;
  const bids = options.filter(
    option => option.action.kind === 'bid' && option.action.amount !== null
  );
  return options.filter(option => !bids.slice(1).includes(option));
}

/**
 * Where the player stands once the bids and takeover answers this state is waiting for
 * have been given, each by a player who picks what is best for themselves.
 */
function settledStanding(state: GameState, index: number, depth = 0): number {
  const [decision] = state.pending;
  // A sale is worth at least what the bank pays, which is what happens if nobody offers.
  if (decision?.kind === 'offer')
    return settledStanding(
      applyAction(state, decision.playerIndex, { kind: 'offer', amount: null }),
      index,
      depth
    );
  if (!decision || !ANSWERED_AT_ONCE.has(decision.kind) || depth > 5)
    return standing(state, index);
  const decider = decision.playerIndex;
  let best: { own: number; next: GameState } | null = null;
  for (const option of botOptions(state)) {
    const own = settledStanding(option.next, decider, depth + 1);
    if (!best || own > best.own) best = { own, next: option.next };
  }
  if (!best) return standing(state, index);
  return decider === index ? best.own : settledStanding(best.next, index, depth + 1);
}

type Weighed = { option: Option; value: number };

function weigh(index: number, options: Option[]): Weighed[] {
  return options.map(option => ({
    option,
    value: settledStanding(option.next, index),
  }));
}

/** The one with the highest value, the first of them when several are the same. */
function topOf(weighed: Weighed[]): Weighed | null {
  return weighed.reduce<Weighed | null>(
    (top, next) => (!top || next.value > top.value ? next : top),
    null
  );
}

function best(index: number, options: Option[]): Option | null {
  return topOf(weigh(index, options))?.option ?? null;
}

/** Whether taking this milestone now is wise: the one that ends the game only when ahead. */
function wantsMilestone(state: GameState, index: number, id: MilestoneId): boolean {
  if (!milestoneMet(state, index, id)) return false;
  const player = state.players[index];
  const last = player.milestones.length + 1 >= P.MSR_END[state.players.length];
  if (!last || state.trigger !== null || state.year >= P.YEARS - 1) return true;
  const mine = scoreOf(state, index).total + P.MSR_PTS;
  return state.players.every(
    (_, other) => other === index || scoreOf(state, other).total + 12 <= mine
  );
}

function endOfTurn(state: GameState, index: number): Action {
  const claim = state.milestoneRow.find(id => wantsMilestone(state, index, id));
  return claim ? { kind: 'endTurn', claim } : { kind: 'endTurn' };
}

/** Steps that are not weighed by where they lead: these end the turn, or draw unseen cards. */
const NOT_WEIGHED = new Set<Action['kind']>([
  'endTurn',
  'pass',
  'discardRaid',
  'openReport',
  'reorganize',
]);
const RESEARCH = new Set<Action['kind']>(['researchMarket', 'researchDeck']);

/**
 * 顺势派 can never play 恶意收购, so any other card is better. Only while the deck has
 * cards: once it is empty the discards come back, this one among them.
 */
function swapsRaid(state: GameState, index: number, options: Option[]): boolean {
  return (
    hasSide(state.players[index], 'MOM') &&
    state.driverDeck.length > 0 &&
    options.some(option => option.action.kind === 'discardRaid')
  );
}

/**
 * Whether to start again: whenever it is allowed and there is no company to buy instead,
 * from hand or by a 恶意收购 that would be worth its price.
 */
function shouldReorganize(options: Option[], steps: Weighed[], now: number): boolean {
  const kinds = new Set(options.map(option => option.action.kind));
  if (!kinds.has('reorganize') || kinds.has('acquire')) return false;
  const raids = steps.filter(({ option }) => option.action.kind === 'hostile');
  return raids.every(({ value }) => value <= now + WORTH_DOING);
}

/**
 * The report to open instead of the best other step, or null. It has to beat the other
 * ways to do research. It goes before a more valuable step that the moved multiple helps.
 */
function openingAction(
  state: GameState,
  index: number,
  steps: Weighed[],
  now: number
): Action | null {
  if (state.turn?.slot !== null) return null;
  const opening = reportToOpen(state, index);
  if (!opening) return null;
  const gainOf = (weighed: Weighed[]): number => (topOf(weighed)?.value ?? now) - now;
  const research = steps.filter(({ option }) => RESEARCH.has(option.action.kind));
  if (opening.value <= Math.max(gainOf(research) * CARD_TRUST, WORTH_DOING)) return null;
  const others = steps.filter(step => !research.includes(step));
  return opening.value > gainOf(others) || opening.helps ? opening.action : null;
}

/** On its own turn: the step that helps most, else a pass, else the end of the turn. */
function turnAction(state: GameState, index: number, options: Option[]): Action {
  if (swapsRaid(state, index, options)) return { kind: 'discardRaid' };
  const now = standing(state, index);
  const steps = weigh(
    index,
    options.filter(option => !NOT_WEIGHED.has(option.action.kind))
  );
  if (shouldReorganize(options, steps, now)) return { kind: 'reorganize' };
  const opening = openingAction(state, index, steps, now);
  if (opening) return opening;
  const pick = topOf(steps);
  if (pick && pick.value > now + WORTH_DOING) return pick.option.action;
  if (state.turn?.slot !== null) return endOfTurn(state, index);
  const used = state.players[index].usedSlots;
  const slot = PASS_ORDER.find(candidate => !used.includes(candidate)) ?? 'exit';
  return { kind: 'pass', slot };
}

/** At the reinvestment step: pay wherever it helps, then finish. */
function reinvestAction(state: GameState, index: number, options: Option[]): Action {
  const now = standing(state, index);
  const payments = options.filter(option => option.action.kind === 'reinvest');
  const pick = best(index, payments);
  if (pick && standing(pick.next, index) > now + WORTH_DOING) return pick.action;
  return { kind: 'finishReinvest' };
}

/** What a computer player does when the game is waiting for it. */
export function chooseAction(state: GameState): Action {
  const index = awaitedPlayer(state);
  if (index === null) throw new Error('The game is over');
  const [decision] = state.pending;
  if (decision?.kind === 'follow')
    return { kind: 'follow', amount: followAmount(state, decision) };
  if (decision?.kind === 'offer')
    return { kind: 'offer', amount: offerFor(state, decision) };
  if (decision?.kind === 'pickOffer')
    return { kind: 'pickOffer', buyer: highestOffered(decision.offers) };
  const options = botOptions(state);
  if (options.length === 0) throw new Error('No legal action');
  if (!decision) return turnAction(state, index, options);
  if (decision.kind === 'reinvest') return reinvestAction(state, index, options);
  return (best(index, options) ?? options[0]).action;
}

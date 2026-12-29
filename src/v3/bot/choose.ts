import { standing } from '#src/v3/bot/value';
import { P } from '#src/v3/data/params';
import { awaitedPlayer } from '#src/v3/game';
import type { Action } from '#src/v3/game';
import { legalOptions } from '#src/v3/options';
import type { Option } from '#src/v3/options';
import { hasSide, milestoneMet, scoreOf } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import type { ActionSlot, MilestoneId } from '#src/v3/types';

/** A step has to improve the player's standing by this much to be worth taking. */
const WORTH_DOING = 0.5;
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

function best(state: GameState, index: number, options: Option[]): Option | null {
  let top: { option: Option; value: number } | null = null;
  for (const option of options) {
    const value = settledStanding(option.next, index);
    if (!top || value > top.value) top = { option, value };
  }
  return top?.option ?? null;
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
const NOT_WEIGHED = new Set<Action['kind']>(['endTurn', 'pass', 'discardRaid']);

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

/** On its own turn: the step that helps most, else a pass, else the end of the turn. */
function turnAction(state: GameState, index: number, options: Option[]): Action {
  if (swapsRaid(state, index, options)) return { kind: 'discardRaid' };
  const now = standing(state, index);
  const steps = options.filter(option => !NOT_WEIGHED.has(option.action.kind));
  const pick = best(state, index, steps);
  if (pick && settledStanding(pick.next, index) > now + WORTH_DOING) return pick.action;
  if (state.turn?.slot !== null) return endOfTurn(state, index);
  const used = state.players[index].usedSlots;
  const slot = PASS_ORDER.find(candidate => !used.includes(candidate)) ?? 'exit';
  return { kind: 'pass', slot };
}

/** At the reinvestment step: pay wherever it helps, then finish. */
function reinvestAction(state: GameState, index: number, options: Option[]): Action {
  const now = standing(state, index);
  const payments = options.filter(option => option.action.kind === 'reinvest');
  const pick = best(state, index, payments);
  if (pick && standing(pick.next, index) > now + WORTH_DOING) return pick.action;
  return { kind: 'finishReinvest' };
}

/** What a computer player does when the game is waiting for it. */
export function chooseAction(state: GameState): Action {
  const index = awaitedPlayer(state);
  if (index === null) throw new Error('The game is over');
  const options = botOptions(state);
  if (options.length === 0) throw new Error('No legal action');
  const [decision] = state.pending;
  if (!decision) return turnAction(state, index, options);
  if (decision.kind === 'reinvest') return reinvestAction(state, index, options);
  return (best(state, index, options) ?? options[0]).action;
}

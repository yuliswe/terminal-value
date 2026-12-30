import { whileChoosing } from '#src/v3/bot/memo';
import { offerFor, highestOffered, raisesFor } from '#src/v3/bot/offers';
import { followAmount, reportToOpen } from '#src/v3/bot/reports';
import { standing } from '#src/v3/bot/value';
import type { Known } from '#src/v3/bot/value';
import { applyAction, awaitedPlayer } from '#src/v3/game';
import type { Action, Offered } from '#src/v3/game';
import { legalOptions } from '#src/v3/options';
import type { Option } from '#src/v3/options';
import { hasSide } from '#src/v3/rules';
import type { Decision, GameState } from '#src/v3/state';
import type { ActionSlot } from '#src/v3/types';

type RaiseDecision = Extract<Decision, { kind: 'raise' }>;

/** A step has to improve the player's standing by this much to be worth taking. */
const WORTH_DOING = 0.5;
/**
 * How much of what new cards promise is counted against a report that could be opened
 * instead: many of them are never played, while the money on a report comes this year.
 */
const CARD_TRUST = 0.5;
/** Decisions of other players that a computer player thinks through before it acts. */
const ANSWERED_AT_ONCE = new Set([
  'bid',
  'answerBid',
  'raise',
  'answerRaise',
  'takeover',
]);
/** Slots a player with nothing useful to do passes on, least useful first. */
const PASS_ORDER: ActionSlot[] = ['exit', 'finance', 'operate', 'acquire', 'research'];
/** Moves that spend no action, so the turn is still to be used after them. */
const FREE_MOVES = new Set<Action['kind']>(['order', 'cancelOrder']);

/** Raises go by what the card is worth to the player rather than by the lowest ones. */
function raiseOptions(state: GameState, decision: RaiseDecision): Option[] {
  return [null, ...raisesFor(state, decision)].map(amount => {
    const action = { kind: 'raise' as const, amount };
    return { action, next: applyAction(state, decision.playerIndex, action) };
  });
}

/** Bots bid the minimum or stay out; the higher candidate bids are for people. */
function botOptions(state: GameState): Option[] {
  const [decision] = state.pending;
  if (decision?.kind === 'raise') return raiseOptions(state, decision);
  const options = legalOptions(state);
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
function settledStanding(
  state: GameState,
  index: number,
  known: Known = null,
  depth = 0
): number {
  const [decision] = state.pending;
  // A sale is worth at least what the bank pays, which is what happens if nobody offers.
  if (decision?.kind === 'offer')
    return settledStanding(
      applyAction(state, decision.playerIndex, { kind: 'offer', amount: null }),
      index,
      known,
      depth
    );
  if (!decision || !ANSWERED_AT_ONCE.has(decision.kind) || depth > 5)
    return standing(state, index, known);
  const decider = decision.playerIndex;
  const seen = visibleTo(state, decider);
  let best: { own: number; next: GameState } | null = null;
  for (const option of botOptions(state)) {
    const own = settledStanding(option.next, decider, seen, depth + 1);
    if (!best || own > best.own) best = { own, next: option.next };
  }
  if (!best) return standing(state, index, known);
  return settledStanding(best.next, index, known, depth + 1);
}

type Weighed = { option: Option; value: number };

/** Every card the player can name now; one that a move turns up is not known beforehand. */
function visibleTo(state: GameState, index: number): Known {
  const lying = [...state.market, ...state.driverMarket, ...state.flagshipMarket];
  const drawn = state.pending.flatMap(decision =>
    decision.kind === 'keep' && decision.playerIndex === index ? decision.options : []
  );
  return new Set([
    ...lying.filter((id): id is string => id !== null),
    ...state.players[index].hand,
    ...drawn,
  ]);
}

function weigh(state: GameState, index: number, options: Option[]): Weighed[] {
  const known = visibleTo(state, index);
  return options.map(option => ({
    option,
    value: settledStanding(option.next, index, known),
  }));
}

/** The one with the highest value, the first of them when several are the same. */
function topOf(weighed: Weighed[]): Weighed | null {
  return weighed.reduce<Weighed | null>(
    (top, next) => (!top || next.value > top.value ? next : top),
    null
  );
}

function best(state: GameState, index: number, options: Option[]): Option | null {
  return topOf(weigh(state, index, options))?.option ?? null;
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
  const buys = kinds.has('acquire') || kinds.has('buyDirect');
  if (!kinds.has('reorganize') || buys) return false;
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

/** The pass that leaves the player best off, the least useful slot first when several do. */
function bestPass(state: GameState, index: number, options: Option[]): Weighed | null {
  const passes = PASS_ORDER.flatMap(slot =>
    options.filter(({ action }) => action.kind === 'pass' && action.slot === slot)
  );
  return topOf(weigh(state, index, passes));
}

/**
 * Every step with what it adds. A turn has to be spent on something, so a step that takes
 * the action is measured against passing, not against standing still.
 */
function weighSteps(
  state: GameState,
  index: number,
  options: Option[],
  pass: Weighed | null
): Weighed[] {
  const now = standing(state, index);
  const spent = pass ? now - pass.value : 0;
  const steps = options.filter(({ action }) => !NOT_WEIGHED.has(action.kind));
  return weigh(state, index, steps).map(({ option, value }) => ({
    option,
    value: FREE_MOVES.has(option.action.kind) ? value : value + spent,
  }));
}

/** On its own turn: the step that helps most, else a pass, else the end of the turn. */
function turnAction(state: GameState, index: number, options: Option[]): Action {
  if (swapsRaid(state, index, options)) return { kind: 'discardRaid' };
  const now = standing(state, index);
  const pass = bestPass(state, index, options);
  const steps = weighSteps(state, index, options, pass);
  if (shouldReorganize(options, steps, now)) return { kind: 'reorganize' };
  const opening = openingAction(state, index, steps, now);
  if (opening) return opening;
  const pick = topOf(steps);
  if (pick && pick.value > now + WORTH_DOING) return pick.option.action;
  return pass ? pass.option.action : { kind: 'endTurn' };
}

/** At the reinvestment step: pay wherever it helps, then finish. */
function reinvestAction(state: GameState, index: number, options: Option[]): Action {
  const now = standing(state, index);
  const payments = options.filter(option => option.action.kind === 'reinvest');
  const pick = best(state, index, payments);
  if (pick && standing(pick.next, index) > now + WORTH_DOING) return pick.action;
  return { kind: 'finishReinvest' };
}

/** The action alone, without what the option says about taking it back. */
function plain({ final, ...action }: Offered): Action {
  void final;
  return action;
}

/** What a computer player does when the game is waiting for it. */
export function chooseAction(state: GameState): Action {
  return whileChoosing(state, () => plain(chosen(state)));
}

function chosen(state: GameState): Offered {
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
  return (best(state, index, options) ?? options[0]).action;
}

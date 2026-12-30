import { perBoard, tableNow } from '#src/v3/bot/memo';
import { P } from '#src/v3/data/params';
import { scoreOf } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';

/**
 * What 1 cash is worth in points by the number of years it can still be spent in, this one
 * included. Cash does not score, so with no year left it is worth nothing. The later years
 * are low because actions run out before cash does: at higher rates the computer players
 * end with more of it unspent and score less.
 */
export const RATES = [0, 0.1, 0.25, 0.4, 0.55, 0.7, 0.8, 0.9, 1, 1, 1];
/** In the last turn of the game there is nothing left to save it for. */
const LAST_TURN_RATE = 0.02;
/** Cash beyond what the remaining purchases can take is worth only part of that. */
const SPENT_A_YEAR = 40;
const ALWAYS_OF_USE = 40;
const IDLE_SHARE = 0.2;
/** What the leader's score is taken to grow by in a year. */
const GROWTH_A_YEAR = 90;

/** The last year of the game, going by when somebody is likely to reach the score line. */
function lastYear(state: GameState): number {
  const top = Math.max(...state.players.map((_, index) => scoreOf(state, index).total));
  const missing = P.END_SCORE[state.players.length] - top;
  const settlements = Math.max(1, Math.ceil(missing / GROWTH_A_YEAR));
  return Math.min(P.YEARS, state.year + settlements - 1);
}

/** Years of cash flow still to come, counting this one until its settlement has paid out. */
export function yearsLeft(state: GameState): number {
  const collected = state.phase === 'settlement' || state.phase === 'finished';
  // Read off the table as it is: a move that adds to the score is not to look worse for it.
  const now = tableNow(state);
  const last = Math.max(state.year, perBoard(now, 'last year', () => lastYear(now)));
  return last - state.year + (collected ? 0 : 1);
}

/** Turns the player still has this year after the one now being played. */
function turnsAfterThis(state: GameState, index: number): number {
  const { turn } = state;
  const now = turn?.playerIndex === index && turn.slot === null ? 1 : 0;
  return P.NACT - state.players[index].usedSlots.length - now;
}

/** What 1 more cash is worth to the player now. */
export function cashRate(state: GameState, index: number): number {
  const years = yearsLeft(state);
  if (years !== 1 || state.phase !== 'playing' || turnsAfterThis(state, index) > 0)
    return RATES[years];
  return state.turn?.playerIndex === index ? LAST_TURN_RATE : 0;
}

/** What this much cash is worth to the player now. */
export function cashWorth(state: GameState, index: number, cash: number): number {
  const bought = state.players[index].usedSlots.includes('acquire') ? 1 : 0;
  const useful = ALWAYS_OF_USE + SPENT_A_YEAR * Math.max(0, yearsLeft(state) - bought);
  const idle = Math.max(0, cash - useful);
  return cashRate(state, index) * (cash - idle * (1 - IDLE_SHARE));
}

/** What paying a price takes off the player's standing. */
export function spendWorth(state: GameState, index: number, price: number): number {
  const { cash } = state.players[index];
  if (price > cash) return price * cashRate(state, index);
  return cashWorth(state, index, cash) - cashWorth(state, index, cash - price);
}

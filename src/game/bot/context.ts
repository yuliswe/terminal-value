import { MAX_YEARS } from '#src/game/constants';
import type { GameState, Philosophies, Player } from '#src/game/types';

/** Everything a computer player's heuristics read while choosing a move. */
export type BotContext = {
  state: GameState;
  index: number;
  me: Player;
  /** Year-end settlements still to come for a company held from now on. */
  rem: number;
  /** Fixed philosophies where the tile is flipped, the intended ones otherwise. */
  plan: Required<Philosophies>;
};

const DEFAULT_PLAN: Required<Philosophies> = {
  financing: 'equity',
  picking: 'growth',
  valuation: 'intrinsic',
};

export function makeContext(state: GameState, index: number): BotContext {
  const me = state.players[index];
  const finalAction = state.phase === 'playing' && state.turn.final;
  const yearsLeft = MAX_YEARS - state.year + 1;
  return {
    state,
    index,
    me,
    rem: finalAction ? 0 : Math.max(1, yearsLeft),
    plan: { ...DEFAULT_PLAN, ...me.botPlan, ...me.philosophies },
  };
}

/** Cash the bot keeps back so that negative cash flows cannot default it. */
export function cashReserve(context: BotContext, netFlow: number): number {
  const { me } = context;
  if (context.rem === 0) return 0;
  const income = netFlow - me.debt;
  return Math.max(0, -income) + (netFlow < 0 ? 1 : 0);
}

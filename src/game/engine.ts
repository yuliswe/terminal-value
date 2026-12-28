import { acquire, skipSwap } from '#src/game/actions/acquire';
import { claim, endTurn, pass } from '#src/game/actions/claim';
import type { Handler } from '#src/game/actions/common';
import { exit } from '#src/game/actions/exit';
import { finance } from '#src/game/actions/finance';
import {
  endOperate,
  operate,
  playDriver,
  reinvest,
  useSkill,
} from '#src/game/actions/operate';
import { research, researchKeep } from '#src/game/actions/research';
import {
  openCheckpoint,
  settleCheckpoint,
  undoTurn,
} from '#src/game/checkpoint';
import {
  decideDefault,
  decideDiscard,
  decidePhilosophy,
  decideRetain,
} from '#src/game/decisions';
import { ensure } from '#src/game/errors';
import type { Action, GameState } from '#src/game/types';

type Handlers = {
  [K in Exclude<Action['type'], 'undo'>]: Handler<Extract<Action, { type: K }>>;
};

const HANDLERS: Handlers = {
  research,
  researchKeep,
  acquire,
  skipSwap,
  operate,
  playDriver,
  reinvest,
  useSkill,
  endOperate,
  finance,
  exit,
  pass,
  claim,
  endTurn,
  decideRetain,
  decideDefault,
  decidePhilosophy,
  decideDiscard,
};

/** The player the game is waiting for, or null once it is over. */
export function actingPlayer(
  state: Pick<GameState, 'phase' | 'decision' | 'turn'>
): number | null {
  if (state.phase === 'finished') return null;
  if (state.decision) return state.decision.playerIndex;
  return state.turn.playerIndex;
}

/**
 * Applies one move and returns the new state. The input is never changed:
 * handlers work on a copy, and a rejected move throws a GameError.
 */
export function applyAction(
  state: GameState,
  playerIndex: number,
  action: Action
): GameState {
  ensure(state.phase !== 'finished', '游戏已经结束');
  ensure(actingPlayer(state) === playerIndex, '还没轮到你');
  if (action.type === 'undo') return undoTurn(state, playerIndex);
  const handler = HANDLERS[action.type] as Handler<Action> | undefined;
  ensure(handler, '未知的动作');
  const draft = structuredClone(state);
  openCheckpoint(draft, state);
  handler(draft, playerIndex, action);
  settleCheckpoint(draft);
  return draft;
}

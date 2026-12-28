import { addLog } from '#src/game/draft';
import { ensure } from '#src/game/errors';
import { scoreSeats } from '#src/game/scoring';
import type { GameState } from '#src/game/types';

/** The state as text, without the fields that describe the checkpoint itself. */
function snapshotOf(state: GameState): string {
  return JSON.stringify({
    ...state,
    checkpoint: null,
    turn: { ...state.turn, canUndo: false },
  });
}

function isTurnStart(state: GameState): boolean {
  return (
    state.phase === 'playing' &&
    !state.decision &&
    state.turn.stage.kind === 'choose'
  );
}

/**
 * Before the first move of a turn: remember where the turn started, and what
 * everyone's score was, so the turn's effect on the scores can be shown.
 */
export function openCheckpoint(draft: GameState, before: GameState): void {
  if (!isTurnStart(before)) return;
  draft.checkpoint = snapshotOf(before);
  draft.turn.scoresBefore = scoreSeats(before.players, before.multiples);
}

/**
 * Called when the player has just seen new cards. Taking the turn back from
 * here on returns to this moment, so that a draw can never be undone.
 */
export function sealCheckpoint(draft: GameState): void {
  draft.checkpoint = snapshotOf(draft);
}

/** After a move: drop the checkpoint if the turn is over, else see what can be undone. */
export function settleCheckpoint(draft: GameState): void {
  const midTurn =
    draft.phase === 'playing' &&
    !draft.decision &&
    draft.turn.stage.kind !== 'choose';
  if (!midTurn) {
    draft.checkpoint = null;
    draft.turn.canUndo = false;
    return;
  }
  draft.turn.canUndo =
    draft.checkpoint !== null && snapshotOf(draft) !== draft.checkpoint;
}

/** Takes back everything the player has done since the checkpoint. */
export function undoTurn(state: GameState, playerIndex: number): GameState {
  ensure(
    state.phase === 'playing' && state.turn.canUndo && state.checkpoint,
    '现在没有可以撤销的行动'
  );
  const restored = JSON.parse(state.checkpoint) as GameState;
  restored.checkpoint = state.checkpoint;
  addLog(
    restored,
    playerIndex,
    `${restored.players[playerIndex].name} 撤销了刚才的行动`
  );
  return restored;
}

import { SLOT_NAMES } from '#src/game/constants';
import { ensure } from '#src/game/errors';
import type { ActionSlot, GameState, Player, TurnStage } from '#src/game/types';

export type Handler<A> = (
  draft: GameState,
  playerIndex: number,
  action: A
) => void;

export function ensureStage<K extends TurnStage['kind']>(
  draft: GameState,
  kind: K
): Extract<TurnStage, { kind: K }> {
  ensure(draft.phase === 'playing', '现在不是行动阶段');
  const { stage } = draft.turn;
  ensure(stage.kind === kind, '现在不能做这个动作');
  return stage as Extract<TurnStage, { kind: K }>;
}

/** Puts the player's disc on an action space. Final actions ignore used spaces. */
export function takeSlot(
  draft: GameState,
  player: Player,
  slot: ActionSlot
): void {
  ensureStage(draft, 'choose');
  if (draft.turn.final) return;
  ensure(
    !player.usedSlots.includes(slot),
    `今年已经用过「${SLOT_NAMES[slot]}」`
  );
  player.usedSlots.push(slot);
}

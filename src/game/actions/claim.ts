import { type Handler, ensureStage, takeSlot } from '#src/game/actions/common';
import {
  MILESTONE_POINTS,
  MILESTONES_TO_END,
  SLOT_NAMES,
} from '#src/game/constants';
import { MILESTONES } from '#src/game/data/milestones';
import { addLog } from '#src/game/draft';
import { ensure } from '#src/game/errors';
import { advanceTurn, finishMainAction, triggerEnd } from '#src/game/flow';
import { claimableMilestones } from '#src/game/milestones';
import type { Action } from '#src/game/types';

export const claim: Handler<Extract<Action, { type: 'claim' }>> = (
  draft,
  playerIndex,
  action
) => {
  ensureStage(draft, 'confirm');
  ensure(!draft.turn.claimed, '每回合最多放 1 个里程碑标记');
  ensure(
    claimableMilestones(draft, playerIndex).includes(action.milestone),
    '现在不能放这块里程碑'
  );
  const player = draft.players[playerIndex];
  const taken = (draft.claims[action.milestone] ??= []);
  const points = MILESTONE_POINTS[taken.length];
  taken.push(playerIndex);
  player.milestones.push(action.milestone);
  player.milestonePoints += points;
  addLog(
    draft,
    playerIndex,
    `${player.name} 达成里程碑「${MILESTONES[action.milestone].name}」，得 ${points} 分`
  );
  draft.turn.claimed = true;
  if (player.milestones.length >= MILESTONES_TO_END && draft.trigger === null)
    triggerEnd(draft, playerIndex);
};

/** The player confirms the turn is over. Nothing in it can be undone after this. */
export const endTurn: Handler<Extract<Action, { type: 'endTurn' }>> = draft => {
  ensureStage(draft, 'confirm');
  advanceTurn(draft);
};

/** Placing a disc on an action space without doing anything. */
export const pass: Handler<Extract<Action, { type: 'pass' }>> = (
  draft,
  playerIndex,
  action
) => {
  const player = draft.players[playerIndex];
  takeSlot(draft, player, action.slot);
  addLog(
    draft,
    playerIndex,
    `${player.name} 把圆片放在「${SLOT_NAMES[action.slot]}」，空过`
  );
  finishMainAction(draft);
};

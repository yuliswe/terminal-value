import { cardOf, companyOf } from '#src/game/cards';
import { sealCheckpoint } from '#src/game/checkpoint';
import { type Handler, ensureStage, takeSlot } from '#src/game/actions/common';
import { DRIVER_EFFECTS, logDriver } from '#src/game/actions/drivers';
import { MAX_DRIVERS_PER_OPERATE, TURNAROUND_COST } from '#src/game/constants';
import { DRIVERS } from '#src/game/data/drivers';
import { addLog, placeGrowth, removeFromHand } from '#src/game/draft';
import { ensure } from '#src/game/errors';
import { finishMainAction } from '#src/game/flow';
import {
  findHolding,
  growthRoom,
  reinvestCost,
  reinvestLimit,
  riskOf,
  skillOf,
} from '#src/game/rules';
import type { Action, GameState, Holding } from '#src/game/types';

export const operate: Handler<Extract<Action, { type: 'operate' }>> = (
  draft,
  playerIndex
) => {
  takeSlot(draft, draft.players[playerIndex], 'operate');
  draft.turn.stage = {
    kind: 'operate',
    progress: { driversPlayed: 0, reinvested: {}, skillsUsed: [] },
  };
};

export const playDriver: Handler<Extract<Action, { type: 'playDriver' }>> = (
  draft,
  playerIndex,
  action
) => {
  const { progress } = ensureStage(draft, 'operate');
  const player = draft.players[playerIndex];
  ensure(player.hand.includes(action.cardId), '这张牌不在你的手牌里');
  const card = cardOf(action.cardId);
  ensure(card.kind === 'driver', '这不是驱动牌');
  ensure(
    progress.driversPlayed < MAX_DRIVERS_PER_OPERATE,
    '每次经营最多打 2 张驱动牌'
  );
  const spec = DRIVERS[card.type];
  ensure(player.cash >= spec.cost, '现金不够付这张牌的费用');

  const effect = DRIVER_EFFECTS[card.type]({
    draft,
    playerIndex,
    targets: action,
  });
  player.cash -= spec.cost;
  removeFromHand(player, card.id);
  draft.discard.push(card.id);
  progress.driversPlayed += 1;
  logDriver(draft, playerIndex, spec.name, effect);
  // Drawn cards have been seen; undo may not go back past this point.
  if (card.type === 'dueDiligence') sealCheckpoint(draft);
};

export const reinvest: Handler<Extract<Action, { type: 'reinvest' }>> = (
  draft,
  playerIndex,
  action
) => {
  const { progress } = ensureStage(draft, 'operate');
  const player = draft.players[playerIndex];
  const holding = findHolding(player, action.cardId);
  ensure(holding, '你没有这家公司');
  ensure(growthRoom(holding) > 0, '这家公司的增长潜力已经放满');
  const placed = progress.reinvested[holding.cardId] ?? 0;
  ensure(
    placed < reinvestLimit(holding, player),
    '这家公司这次行动不能再放增长标记'
  );
  const cost = reinvestCost(holding, player, placed);
  ensure(player.cash >= cost, '现金不够付再投资成本');

  player.cash -= cost;
  if (holding.isNew) holding.paid += cost;
  progress.reinvested[holding.cardId] = placed + 1;
  placeGrowth({ draft, playerIndex, holding, count: 1 });
  addLog(
    draft,
    playerIndex,
    `${player.name} 再投资 ${companyOf(holding.cardId).name}：付 ${cost}，现金流 +1`
  );
};

function changeManagement(holding: Holding): string {
  ensure(riskOf(holding) > 0, '这家公司的风险已经是 0');
  holding.riskMod -= 1;
  return '管理层更换，风险 −1';
}

function turnAround(
  draft: GameState,
  playerIndex: number,
  holding: Holding
): string {
  const player = draft.players[playerIndex];
  ensure(!holding.restructured, '这家公司已经停止衰退');
  ensure(player.cash >= TURNAROUND_COST, '现金不够付 10');
  player.cash -= TURNAROUND_COST;
  holding.restructured = true;
  return '困境反转，付 10 现金，此后不再衰退';
}

export const useSkill: Handler<Extract<Action, { type: 'useSkill' }>> = (
  draft,
  playerIndex,
  action
) => {
  const { progress } = ensureStage(draft, 'operate');
  const player = draft.players[playerIndex];
  const holding = findHolding(player, action.cardId);
  ensure(holding, '你没有这家公司');
  ensure(
    !progress.skillsUsed.includes(holding.cardId),
    '这个技能每次行动只能用一次'
  );
  const skill = skillOf(holding);
  ensure(
    skill === 'managementChange' || skill === 'turnaround',
    '这家公司没有可以在经营时使用的技能'
  );
  const effect =
    skill === 'managementChange'
      ? changeManagement(holding)
      : turnAround(draft, playerIndex, holding);
  progress.skillsUsed.push(holding.cardId);
  addLog(
    draft,
    playerIndex,
    `${player.name} 的 ${companyOf(holding.cardId).name}：${effect}`
  );
};

export const endOperate: Handler<
  Extract<Action, { type: 'endOperate' }>
> = draft => {
  ensureStage(draft, 'operate');
  finishMainAction(draft);
};

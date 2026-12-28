import { cardName } from '#src/game/cards';
import { type Handler } from '#src/game/actions/common';
import { PHILOSOPHIES } from '#src/game/data/philosophies';
import {
  addLog,
  describeCards,
  discardHolding,
  removeFromHand,
} from '#src/game/draft';
import { ensure } from '#src/game/errors';
import { resumeSettlement } from '#src/game/flow';
import { findHolding, liquidationValue } from '#src/game/rules';
import type { Action, Decision, GameState } from '#src/game/types';

function takeDecision<K extends Decision['kind']>(
  draft: GameState,
  kind: K
): Extract<Decision, { kind: K }> {
  const { decision } = draft;
  ensure(decision && decision.kind === kind, '现在不需要做这个决定');
  draft.decision = null;
  return decision as Extract<Decision, { kind: K }>;
}

export const decideRetain: Handler<
  Extract<Action, { type: 'decideRetain' }>
> = (draft, playerIndex, action) => {
  const decision = takeDecision(draft, 'retain');
  const settlement = draft.settlement!;
  settlement.retainAsked.push(decision.cardId);
  if (action.accept) {
    settlement.retainAccepted.push(decision.cardId);
    const what =
      decision.skill === 'buyback' ? '弃掉 1 个稀释标记' : '放 1 个增长标记';
    addLog(
      draft,
      playerIndex,
      `${draft.players[playerIndex].name} 不收 ${cardName(decision.cardId)} 的现金流，改为${what}`,
      'settlement'
    );
  }
  resumeSettlement(draft);
};

export const decideDefault: Handler<
  Extract<Action, { type: 'decideDefault' }>
> = (draft, playerIndex, action) => {
  takeDecision(draft, 'default');
  const player = draft.players[playerIndex];
  const holding = findHolding(player, action.cardId);
  ensure(holding, '你没有这家公司');
  const value = liquidationValue(holding);
  player.cash += value;
  discardHolding(draft, player, holding.cardId);
  addLog(
    draft,
    playerIndex,
    `⑥ 违约：${player.name} 被迫清算 ${cardName(action.cardId)}，得 ${value}`,
    'settlement'
  );
  resumeSettlement(draft);
};

export const decidePhilosophy: Handler<
  Extract<Action, { type: 'decidePhilosophy' }>
> = (draft, playerIndex, action) => {
  takeDecision(draft, 'philosophy');
  const player = draft.players[playerIndex];
  const tile = PHILOSOPHIES.find(spec => spec.tile === action.tile);
  const side = tile?.sides.find(option => option.id === action.side);
  ensure(tile && side, '没有这块理念板块');
  ensure(!player.philosophies[action.tile], '这块理念板块已经翻定');
  Object.assign(player.philosophies, { [action.tile]: action.side });
  draft.settlement!.philosophyDone += 1;
  addLog(
    draft,
    playerIndex,
    `⑧ 投资理念：${player.name} 翻定「${tile.name}」为 ${side.name}`,
    'settlement'
  );
  resumeSettlement(draft);
};

export const decideDiscard: Handler<
  Extract<Action, { type: 'decideDiscard' }>
> = (draft, playerIndex, action) => {
  const decision = takeDecision(draft, 'discard');
  const player = draft.players[playerIndex];
  const chosen = [...new Set(action.cardIds)];
  ensure(chosen.length === decision.count, `请弃掉 ${decision.count} 张牌`);
  ensure(
    chosen.every(cardId => player.hand.includes(cardId)),
    '只能弃自己的手牌'
  );
  for (const cardId of chosen) {
    removeFromHand(player, cardId);
    draft.discard.push(cardId);
  }
  addLog(
    draft,
    playerIndex,
    `${player.name} 把手牌弃到 6 张：${describeCards(chosen)}`,
    'settlement'
  );
  resumeSettlement(draft);
};

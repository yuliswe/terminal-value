import { cardName } from '#src/game/cards';
import { sealCheckpoint } from '#src/game/checkpoint';
import { type Handler, takeSlot, ensureStage } from '#src/game/actions/common';
import { addLog, drawCard, drawToHand } from '#src/game/draft';
import { ensure } from '#src/game/errors';
import { finishMainAction } from '#src/game/flow';
import type { Action, GameState } from '#src/game/types';

const KEEP = 2;
const LOOK = 3;

function researchMarket(
  draft: GameState,
  playerIndex: number,
  marketIndex: number
): void {
  const player = draft.players[playerIndex];
  const cardId = draft.market[marketIndex];
  ensure(cardId, '公开市场的这个位置没有牌');
  takeSlot(draft, player, 'research');
  player.hand.push(cardId);
  draft.market[marketIndex] = drawCard(draft) ?? null;
  drawToHand(draft, player, 1);
  addLog(
    draft,
    playerIndex,
    `${player.name} 调研：从公开市场拿走 ${cardName(cardId)}，并抽 1 张牌`
  );
  finishMainAction(draft);
}

function researchDeck(draft: GameState, playerIndex: number): void {
  const player = draft.players[playerIndex];
  takeSlot(draft, player, 'research');
  const cards: string[] = [];
  for (let i = 0; i < LOOK; i++) {
    const cardId = drawCard(draft);
    if (cardId) cards.push(cardId);
  }
  addLog(
    draft,
    playerIndex,
    `${player.name} 调研：从牌库抽 ${cards.length} 张`
  );
  if (cards.length <= KEEP) {
    player.hand.push(...cards);
    finishMainAction(draft);
    return;
  }
  draft.turn.stage = { kind: 'researchKeep', cards };
}

export const research: Handler<Extract<Action, { type: 'research' }>> = (
  draft,
  playerIndex,
  action
) => {
  if (action.source === 'market')
    researchMarket(draft, playerIndex, action.marketIndex);
  else researchDeck(draft, playerIndex);
  // The player has seen new cards, so this research cannot be taken back.
  sealCheckpoint(draft);
};

export const researchKeep: Handler<
  Extract<Action, { type: 'researchKeep' }>
> = (draft, playerIndex, action) => {
  const stage = ensureStage(draft, 'researchKeep');
  ensure(stage.cards.includes(action.discard), '这张牌不在刚抽的牌里');
  const player = draft.players[playerIndex];
  player.hand.push(...stage.cards.filter(cardId => cardId !== action.discard));
  draft.discard.push(action.discard);
  finishMainAction(draft);
};

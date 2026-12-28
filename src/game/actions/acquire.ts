import { cardOf, driverTypeOf } from '#src/game/cards';
import { type Handler, takeSlot } from '#src/game/actions/common';
import { NET_CASH_BONUS } from '#src/game/constants';
import {
  addLog,
  moveMultiple,
  newHolding,
  placeGrowth,
  removeFromHand,
} from '#src/game/draft';
import { ensure } from '#src/game/errors';
import { finishMainAction } from '#src/game/flow';
import { acquireBlock, acquirePrice, reinvestCost } from '#src/game/rules';
import type { Action, GameState, Holding } from '#src/game/types';

type AcquireAction = Extract<Action, { type: 'acquire' }>;

function spendIlliquidityCard(draft: GameState, playerIndex: number): void {
  const player = draft.players[playerIndex];
  const cardId = player.hand.find(id => driverTypeOf(id) === 'illiquidity');
  ensure(cardId, '手里没有「流动性折价」');
  removeFromHand(player, cardId);
  draft.discard.push(cardId);
}

/** First mover: pay the reinvestment cost at once for one growth marker. */
function applyFirstMover(
  draft: GameState,
  playerIndex: number,
  holding: Holding
): void {
  const player = draft.players[playerIndex];
  const cost = reinvestCost(holding, player, 0);
  ensure(player.cash >= cost, '现金不够付先发优势的再投资成本');
  player.cash -= cost;
  holding.paid += cost;
  placeGrowth({ draft, playerIndex, holding, count: 1 });
}

function buyCompany(
  draft: GameState,
  playerIndex: number,
  action: AcquireAction
): void {
  const player = draft.players[playerIndex];
  ensure(player.hand.includes(action.cardId), '这张牌不在你的手牌里');
  const card = cardOf(action.cardId);
  ensure(card.kind === 'company', '只能收购公司牌');
  const price = acquirePrice({
    card,
    multiples: draft.multiples,
    philosophies: player.philosophies,
    illiquidity: action.illiquidity,
  });
  const blocked = acquireBlock(player, card, price);
  ensure(!blocked, blocked ?? '');
  if (action.illiquidity) spendIlliquidityCard(draft, playerIndex);

  removeFromHand(player, card.id);
  player.cash -= price;
  const holding = newHolding(card.id, price);
  player.holdings.push(holding);
  moveMultiple(draft, card.industry, 1);
  addLog(draft, playerIndex, `${player.name} 以 ${price} 收购 ${card.name}`);

  if (card.skill === 'netCash') player.cash += NET_CASH_BONUS;
  if (card.skill === 'firstMover' && action.firstMover)
    applyFirstMover(draft, playerIndex, holding);
}

/** Acquire as a main action, or as the follow-up purchase after an exit. */
export const acquire: Handler<AcquireAction> = (draft, playerIndex, action) => {
  const player = draft.players[playerIndex];
  if (draft.turn.stage.kind !== 'swap') takeSlot(draft, player, 'acquire');
  buyCompany(draft, playerIndex, action);
  finishMainAction(draft);
};

export const skipSwap: Handler<
  Extract<Action, { type: 'skipSwap' }>
> = draft => {
  ensure(draft.turn.stage.kind === 'swap', '现在不能做这个动作');
  finishMainAction(draft);
};

import { companyOf, driverTypeOf, isCompany } from '#src/game/cards';
import { type Handler, takeSlot } from '#src/game/actions/common';
import { MAX_HOLDINGS } from '#src/game/constants';
import {
  addLog,
  discardHolding,
  moveMultiple,
  removeFromHand,
} from '#src/game/draft';
import { ensure } from '#src/game/errors';
import { finishMainAction } from '#src/game/flow';
import {
  canUseControlPremium,
  findHolding,
  liquidationValue,
  saleBase,
  salePrice,
} from '#src/game/rules';
import type { Action, GameState, Holding } from '#src/game/types';

type ExitAction = Extract<Action, { type: 'exit' }>;

function spendControlPremium(
  draft: GameState,
  playerIndex: number,
  holding: Holding
): void {
  const player = draft.players[playerIndex];
  const cardId = player.hand.find(id => driverTypeOf(id) === 'controlPremium');
  ensure(cardId, '手里没有「控制权溢价」');
  ensure(
    canUseControlPremium(companyOf(holding.cardId), draft.multiples),
    '行业倍数已经是 10，不能用控制权溢价'
  );
  removeFromHand(player, cardId);
  draft.discard.push(cardId);
}

function sell(
  draft: GameState,
  playerIndex: number,
  holding: Holding,
  controlPremium: boolean
): number {
  const player = draft.players[playerIndex];
  const card = companyOf(holding.cardId);
  ensure(saleBase(holding, player) > 0, '基数是 0 的公司不能出售，只能清算');
  if (controlPremium) spendControlPremium(draft, playerIndex, holding);
  const price = salePrice({
    holding,
    seat: player,
    multiples: draft.multiples,
    controlPremium,
  });
  if (card.skill !== 'consolidation') moveMultiple(draft, card.industry, -1);
  addLog(draft, playerIndex, `${player.name} 以 ${price} 出售 ${card.name}`);
  return price;
}

function liquidate(
  draft: GameState,
  playerIndex: number,
  holding: Holding
): number {
  const player = draft.players[playerIndex];
  const value = liquidationValue(holding);
  addLog(
    draft,
    playerIndex,
    `${player.name} 清算 ${companyOf(holding.cardId).name}，得 ${value}`
  );
  return value;
}

/** Whether the exit just made lets the player buy a replacement right away. */
function maySwap(args: {
  draft: GameState;
  playerIndex: number;
  wasFull: boolean;
  shellLiquidated: boolean;
}): boolean {
  const { draft, playerIndex, wasFull, shellLiquidated } = args;
  const player = draft.players[playerIndex];
  const allowed =
    wasFull || shellLiquidated || player.philosophies.valuation === 'market';
  return allowed && player.hand.some(isCompany);
}

export const exit: Handler<ExitAction> = (draft, playerIndex, action) => {
  const player = draft.players[playerIndex];
  const holding = findHolding(player, action.cardId);
  ensure(holding, '你没有这家公司');
  ensure(!holding.isNew, '今年刚收购的公司不能退出');
  takeSlot(draft, player, 'exit');

  const wasFull = player.holdings.length >= MAX_HOLDINGS;
  const shellLiquidated =
    action.mode === 'liquidate' &&
    companyOf(holding.cardId).skill === 'shellCompany';
  const proceeds =
    action.mode === 'sell'
      ? sell(draft, playerIndex, holding, action.controlPremium ?? false)
      : liquidate(draft, playerIndex, holding);
  player.cash += proceeds;
  player.exits += 1;
  discardHolding(draft, player, holding.cardId);

  if (maySwap({ draft, playerIndex, wasFull, shellLiquidated }))
    draft.turn.stage = { kind: 'swap' };
  else finishMainAction(draft);
};

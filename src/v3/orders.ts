import { companyOf } from '#src/v3/cards';
import { ELEMENT_NAME } from '#src/v3/data/names';
import { holdingOf, nameOf, note } from '#src/v3/effects';
import { supplierOf } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import { turnOf } from '#src/v3/turn';
import type { Element } from '#src/v3/types';

/** Whether any company on the table already has an order placed with this supplier. */
export function supplierTaken(state: GameState, supplierCardId: string): boolean {
  return state.players.some(player =>
    player.holdings.some(holding =>
      Object.values(holding.orders).some(
        order => order.cardId === supplierCardId
      )
    )
  );
}

/**
 * Outsourcing: one of your companies buys a need from another player's supplier. It takes
 * no action and no consent; each supplier card takes one order.
 */
export function placeOrder(
  state: GameState,
  playerIndex: number,
  args: { cardId: string; need: Element; supplier: number; supplierCardId: string }
): void {
  turnOf(state, playerIndex);
  const { cardId, need, supplier, supplierCardId } = args;
  const player = state.players[playerIndex];
  const holding = holdingOf(player, cardId);
  if (supplier === playerIndex)
    throw new Error('Your own companies supply each other without an order');
  if (!companyOf(cardId).needs.includes(need))
    throw new Error(`${nameOf(cardId)} does not need that`);
  if (holding.orders[need] || supplierOf(player, holding, need))
    throw new Error('That need is already supplied');
  holdingOf(state.players[supplier], supplierCardId);
  if (!companyOf(supplierCardId).provides.includes(need))
    throw new Error(`${nameOf(supplierCardId)} does not provide that`);
  if (supplierTaken(state, supplierCardId))
    throw new Error(`${nameOf(supplierCardId)} already has an order`);
  holding.orders[need] = { supplier, cardId: supplierCardId };
  note(
    state,
    playerIndex,
    `${nameOf(cardId)}向${nameOf(supplierCardId)}外购${ELEMENT_NAME[need]}`
  );
}

export function cancelOrder(
  state: GameState,
  playerIndex: number,
  cardId: string,
  need: Element
): void {
  turnOf(state, playerIndex);
  const holding = holdingOf(state.players[playerIndex], cardId);
  if (!holding.orders[need]) throw new Error('No such order');
  delete holding.orders[need];
  note(state, playerIndex, `${nameOf(cardId)}取消外购${ELEMENT_NAME[need]}`);
}

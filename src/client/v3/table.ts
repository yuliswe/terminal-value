import { companyOf } from '#src/v3/cards';
import {
  missingNeeds,
  supplierOf,
  supplyOf,
  terminalValue,
} from '#src/v3/rules';
import type { Element, Holding, Seat } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

/** Where one of a company's needs comes from right now. */
export type NeedState = {
  need: Element;
  source: 'own' | 'order' | 'missing';
  text: string;
};

function nameOf(cardId: string): string {
  return companyOf(cardId).name;
}

function orderText(game: GameView, holding: Holding, need: Element): string {
  const order = holding.orders[need];
  if (!order) return '';
  const owner = game.players[order.supplier].name;
  return `向${owner}的${nameOf(order.cardId)}外购`;
}

/** 转型 supplies one need by itself, so its first need without a supplier counts as own. */
function pivotedNeed(seat: Seat, holding: Holding): Element | undefined {
  const { needs } = companyOf(holding.cardId);
  const supplied = needs.filter(need => supplierOf(seat, holding, need)).length;
  return supplyOf(seat, holding).own > supplied
    ? missingNeeds(seat, holding)[0]
    : undefined;
}

export function needStates(
  game: GameView,
  seat: Seat,
  holding: Holding
): NeedState[] {
  const pivoted = pivotedNeed(seat, holding);
  return companyOf(holding.cardId).needs.map(need => {
    const supplier = supplierOf(seat, holding, need);
    if (supplier)
      return {
        need,
        source: 'own',
        text: `由${nameOf(supplier.cardId)}自己配套`,
      };
    if (need === pivoted) return { need, source: 'own', text: '由「转型」配套' };
    if (holding.orders[need])
      return { need, source: 'order', text: orderText(game, holding, need) };
    return { need, source: 'missing', text: '还缺' };
  });
}

/** Who has an order placed with this supplier card, if anyone. */
export function orderWith(
  game: GameView,
  cardId: string
): { playerIndex: number; customer: string; need: Element } | null {
  for (const [playerIndex, player] of game.players.entries())
    for (const holding of player.holdings)
      for (const [need, order] of Object.entries(holding.orders))
        if (order.cardId === cardId)
          return {
            playerIndex,
            customer: nameOf(holding.cardId),
            need: need as Element,
          };
  return null;
}

/** What the company would score without any dilution marker on it. */
export function undilutedValue(
  game: GameView,
  seat: Seat,
  holding: Holding
): number {
  const clean = { ...holding, diluted: false, pillMarkers: 0 };
  return terminalValue(game, seat, clean).value;
}

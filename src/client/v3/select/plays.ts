import { claimParts } from '#src/client/v3/select/opening';
import { cardOf } from '#src/v3/cards';
import { sectionOf } from '#src/v3/effects';
import type { Action, Offered } from '#src/v3/game';
import type { DriverType, MarketSection } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

/** A legal move and the cards it uses. */
export type GamePlay = {
  action: Offered;
  cards: string[];
};

/** Every copy of a driver kind in the viewer's hand; a move does not say which one it uses. */
function copiesOf(game: GameView, type: DriverType): string[] {
  const hand = game.you === null ? [] : game.players[game.you].hand;
  return hand.filter(cardId => {
    const card = cardOf(cardId);
    return card.kind === 'driver' && card.type === type;
  });
}

function marketCards(
  game: GameView,
  marketIndex: number | null,
  section: MarketSection = 'companies'
): string[] {
  const cardId = marketIndex === null ? null : sectionOf(game, section)[marketIndex];
  return cardId ? [cardId] : [];
}

/** The card sets that stand for a move; more than one when any copy of a card will do. */
export function cardSets(game: GameView, action: Action): string[][] {
  const withCopy = (type: DriverType, cardId: string): string[][] =>
    copiesOf(game, type).map(copy => [copy, cardId]);
  switch (action.kind) {
    case 'researchMarket':
      return [marketCards(game, action.marketIndex, action.section)];
    case 'pickMarket':
      return [marketCards(game, action.marketIndex)];
    case 'buyDirect': {
      const [cardId] = marketCards(game, action.marketIndex, action.section);
      if (!cardId) return [];
      return action.illiquidity ? withCopy('illiq', cardId) : [[cardId]];
    }
    case 'acquire':
      return action.illiquidity
        ? withCopy('illiq', action.cardId)
        : [[action.cardId]];
    case 'hostile':
      return withCopy('raid', action.cardId);
    case 'sell':
      return action.controlPremium
        ? withCopy('ctrl', action.cardId)
        : [[action.cardId]];
    // Each side of a tile is a card.
    case 'tile':
      return [[action.side]];
    case 'order':
      return [[action.cardId, action.supplierCardId]];
    // What is claimed about the card is chosen like cards are.
    case 'openReport':
      return [[action.cardId, ...claimParts(action)]];
    default: {
      const { cardId, cardIds, target, customer } = action as {
        cardId?: string | null;
        cardIds?: string[];
        target?: string;
        customer?: string;
      };
      const named = [cardId, target, customer, ...(cardIds ?? [])];
      // 管理层更换 can name its own company as the target: one card then, not two.
      return [[...new Set(named.filter((id): id is string => Boolean(id)))]];
    }
  }
}

/** The legal moves of these kinds as plays. */
export function playsOf(
  game: GameView,
  wanted: (action: Action) => boolean
): GamePlay[] {
  return game.options.flatMap(action =>
    wanted(action)
      ? cardSets(game, action).map(cards => ({ action, cards }))
      : []
  );
}

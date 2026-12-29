import { reserveOf } from '#src/v3/bot/reserve';
import { addedValue, handValues } from '#src/v3/bot/value';
import { isCompany } from '#src/v3/cards';
import { holdingOf } from '#src/v3/effects';
import type { Decision, GameState } from '#src/v3/state';
import type { Holding, Stake } from '#src/v3/types';

/** What a company bought from another player has to be worth above its price. */
const MARGIN = 8;
/** The part of a purchase from hand that is lost when it has to wait for next year. */
const DELAY = 0.5;

/** The company as it would arrive: newly bought, without its debts and orders. */
function arriving(holding: Holding): Holding {
  return { ...holding, isNew: true, age: 0, debt: 0, orders: {}, freeReinvest: false };
}

/**
 * What a computer player offers for a company on sale, or null. Buying it uses up this
 * year's 收购, so it also has to make up for putting off the best company card in hand.
 */
export function offerFor(
  state: GameState,
  decision: Extract<Decision, { kind: 'offer' }>
): number | null {
  const { playerIndex, seller, cardId, ask, most } = decision;
  const { hand, cash } = state.players[playerIndex];
  const holding = arriving(holdingOf(state.players[seller], cardId));
  const values = handValues(state, playerIndex);
  const instead = hand.map((held, at) => (isCompany(held) ? values[at] * DELAY : 0));
  const margin = Math.max(MARGIN, ...instead);
  const worth = Math.floor(addedValue(state, playerIndex, holding) - margin);
  const spare = Math.floor(cash - reserveOf(state, playerIndex));
  const amount = Math.min(most, worth, spare);
  return amount > ask ? amount : null;
}

/** The seat with the highest offer; the first to have made it when two are the same. */
export function highestOffered(offers: Stake[]): number {
  return offers.reduce((top, offer) => (offer.amount > top.amount ? offer : top))
    .playerIndex;
}

import { companyOf } from '#src/v3/cards';
import {
  cashOut,
  detach,
  discardCompany,
  drawDrivers,
  holdingOf,
  nameOf,
  note,
  oweShortfall,
  payOthers,
} from '#src/v3/effects';
import { allowPurchase } from '#src/v3/leaving';
import { moveMultiple } from '#src/v3/macro';
import {
  hasRoom,
  hasSide,
  hasSkill,
  highestOffer,
  mayAcquire,
  saleBase,
} from '#src/v3/rules';
import { decisionOf } from '#src/v3/state';
import type { Decision, GameState } from '#src/v3/state';
import { hasDisc } from '#src/v3/turn';
import type { Holding } from '#src/v3/types';

type OfferDecision = Extract<Decision, { kind: 'offer' }>;

/** Whether a player could buy the company at more than the ask right now. */
function mayOffer(
  state: GameState,
  playerIndex: number,
  cardId: string,
  ask: number
): boolean {
  const player = state.players[playerIndex];
  return (
    hasRoom(player) &&
    hasDisc(player) &&
    !player.usedSlots.includes('acquire') &&
    player.cash > ask &&
    mayAcquire(state, player, companyOf(cardId))
  );
}

/** Who may make an offer, clockwise from the seller's left. */
export function biddersFor(
  state: GameState,
  seller: number,
  cardId: string,
  ask: number
): number[] {
  const count = state.players.length;
  return Array.from(
    { length: count - 1 },
    (_, offset) => (seller + 1 + offset) % count
  ).filter(index => mayOffer(state, index, cardId, ask));
}

function askBidder(
  state: GameState,
  sale: Omit<OfferDecision, 'playerIndex' | 'most'>,
  playerIndex: number
): OfferDecision {
  const { seller, cardId, ask } = sale;
  const owner = state.players[seller];
  const base = saleBase(owner, holdingOf(owner, cardId));
  const { cash } = state.players[playerIndex];
  return { ...sale, playerIndex, most: highestOffer(ask, base, cash) };
}

/** Starts the sale inquiry. Returns false when there is nobody to ask. */
export function askOthers(
  state: GameState,
  seller: number,
  holding: Holding,
  ask: number
): boolean {
  const { cardId } = holding;
  const [first, ...queue] = biddersFor(state, seller, cardId, ask);
  if (first === undefined) return false;
  note(state, seller, `宣布出售${nameOf(cardId)}，公布价 ${ask}，先向其他玩家询价`);
  const sale = { kind: 'offer' as const, seller, cardId, ask, queue, offers: [] };
  state.pending.unshift(askBidder(state, sale, first));
  return true;
}

/** One offer above the ask, or null to stay out; it need not beat the offers before it. */
export function makeOffer(state: GameState, amount: number | null): void {
  const decision = decisionOf(state, 'offer');
  const { playerIndex, seller, cardId, ask, most, queue } = decision;
  if (amount !== null && (!Number.isInteger(amount) || amount <= ask || amount > most))
    throw new Error(`An offer is more than ${ask} and at most ${most}`);
  const offers =
    amount === null
      ? decision.offers
      : [...decision.offers, { playerIndex, amount }];
  note(state, playerIndex, amount === null ? '不出价' : `出价 ${amount} 买${nameOf(cardId)}`);
  const [next, ...rest] = queue;
  if (next !== undefined) {
    state.pending[0] = askBidder(state, { ...decision, queue: rest, offers }, next);
    return;
  }
  if (offers.length > 0) {
    state.pending[0] = { kind: 'pickOffer', playerIndex: seller, cardId, ask, offers };
    return;
  }
  state.pending.shift();
  sellToBank(state, seller, cardId, ask);
}

/** The seller lets one of the offers through, or null for the bank at the ask. */
export function pickOffer(state: GameState, buyer: number | null): void {
  const { playerIndex, cardId, ask, offers } = decisionOf(state, 'pickOffer');
  if (buyer === null) {
    state.pending.shift();
    sellToBank(state, playerIndex, cardId, ask);
    return;
  }
  const offer = offers.find(made => made.playerIndex === buyer);
  if (!offer) throw new Error('That player made no offer');
  state.pending.shift();
  sellToPlayer(state, playerIndex, cardId, { buyer, ask, amount: offer.amount });
}

/**
 * The company leaves its seller for this much cash, with everything that happens whoever
 * buys it: debts and orders, exit skills and the purchase the sale may allow.
 */
function leave(
  state: GameState,
  playerIndex: number,
  cardId: string,
  proceeds: number
): Holding {
  const player = state.players[playerIndex];
  const holding = holdingOf(player, cardId);
  const wasFull = !hasRoom(player);
  const carveout = hasSkill(player, holding, 'carveout');
  detach(state, playerIndex, cardId);
  cashOut(player, holding, proceeds);
  oweShortfall(player);
  payOthers(state, playerIndex, 'take', 3);
  if (carveout) drawDrivers(state, playerIndex, 2);
  if (state.turn) allowPurchase(state.turn, player, wasFull || hasSide(player, 'K'));
  return holding;
}

/** Sells to the bank at the ask: an exit marker, and the multiple drops a cell. */
export function sellToBank(
  state: GameState,
  playerIndex: number,
  cardId: string,
  ask: number
): void {
  const player = state.players[playerIndex];
  const keepsMultiple = hasSkill(player, holdingOf(player, cardId), 'consol');
  player.exits += 1;
  leave(state, playerIndex, cardId, ask);
  if (!keepsMultiple) moveMultiple(state, companyOf(cardId).industry, -1);
  note(state, playerIndex, `出售${nameOf(cardId)}，得 ${ask} 现金`);
  discardCompany(state, playerIndex, cardId);
}

/**
 * Sells to another player at their offer. The company arrives as one bought this year,
 * with its markers; the purchase takes the buyer's acquire action. The multiple stays.
 */
function sellToPlayer(
  state: GameState,
  playerIndex: number,
  cardId: string,
  { buyer, ask, amount }: { buyer: number; ask: number; amount: number }
): void {
  const owner = state.players[buyer];
  owner.cash -= amount;
  const holding = leave(state, playerIndex, cardId, amount);
  // Cells walked and skills used this year stay with the card: both limits are per company.
  Object.assign(holding, {
    isNew: true,
    age: 0,
    raisedHere: false,
    pricePaid: amount,
    ask,
    freeReinvest: false,
  });
  delete holding.lowestOffer;
  owner.holdings.push(holding);
  owner.usedSlots.push('acquire');
  owner.acquiredThisYear = true;
  note(
    state,
    playerIndex,
    `以 ${amount} 现金把${nameOf(cardId)}卖给${owner.name}，${owner.name}用掉今年的「收购」`
  );
}

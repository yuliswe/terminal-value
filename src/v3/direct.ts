import {
  checkBuyer,
  claimPurchase,
  payRotation,
  placeBought,
  playSideCard,
  sideCardCost,
} from '#src/v3/acquire';
import { companyOf, driverIn } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { marketCard, nameOf, note, pay, removeFromMarket } from '#src/v3/effects';
import { hasReward, hasRoom, mayAcquire, purchasePrice } from '#src/v3/rules';
import { decisionOf } from '#src/v3/state';
import type { Decision, DirectPurchase, GameState, Turn } from '#src/v3/state';
import { hasDisc, releaseSlot, turnOf } from '#src/v3/turn';
import type { DirectSection, Player, Seat, Table } from '#src/v3/types';

type RaiseDecision = Extract<Decision, { kind: 'raise' }>;

export type DirectBuy = {
  section: DirectSection;
  marketIndex: number;
  /** 流动性折价, played along with the purchase. */
  illiquidity?: boolean;
};

/** What a card lying in the market costs this player if they buy it on the spot. */
export function directPrice(
  state: Table,
  seat: Seat,
  section: DirectSection,
  cardId: string,
  illiquidity = false
): number {
  const atPremium = section === 'companies';
  return purchasePrice(state, seat, companyOf(cardId), illiquidity, atPremium);
}

/** Flagships are for everyone in an acquire action; the rest has to be unlocked. */
function checkUnlocked(turn: Turn, player: Player, section: DirectSection): void {
  if (turn.freeAcquire && !hasReward(player, 'rotation'))
    throw new Error('This purchase after an exit is only from your hand');
  if (section === 'companies' && !hasReward(player, 'premium'))
    throw new Error('Buying from the company section is not unlocked');
}

/** What the buyer pays besides the company itself. */
function extrasOf(state: GameState, player: Player, purchase: DirectPurchase): number {
  const card = purchase.illiquidity ? sideCardCost(state, player, 'illiq') : 0;
  return card + purchase.fee;
}

/**
 * Announces buying a card straight from the market. Everything a purchase asks for has to be
 * met now; then every other player who could buy it too may raise, clockwise.
 */
export function buyDirect(
  state: GameState,
  playerIndex: number,
  { section, marketIndex, illiquidity = false }: DirectBuy
): void {
  const turn = turnOf(state, playerIndex);
  const player = state.players[playerIndex];
  const cardId = marketCard(state, section, marketIndex);
  checkUnlocked(turn, player, section);
  checkBuyer(state, player, cardId);
  if (illiquidity && !driverIn(player.hand, 'illiq'))
    throw new Error('You do not hold that driver card');
  const purchase: DirectPurchase = {
    buyer: playerIndex,
    section,
    marketIndex,
    cardId,
    price: directPrice(state, player, section, cardId, illiquidity),
    illiquidity,
    afterExit: turn.freeAcquire,
    fee: turn.freeAcquire ? turn.freeAcquireFee : 0,
  };
  if (purchase.price + extrasOf(state, player, purchase) > player.cash)
    throw new Error('Not enough cash');
  claimPurchase(state, playerIndex);
  const count = state.players.length;
  const others = Array.from(
    { length: count - 1 },
    (_, offset) => (playerIndex + 1 + offset) % count
  );
  const first = nextRaiser(state, purchase, others, null);
  if (!first) {
    complete(state, purchase, 0);
    return;
  }
  const what = section === 'flagships' ? '宣布收购龙头' : '宣布溢价收购';
  note(state, playerIndex, `${what}${nameOf(cardId)}，价格 ${purchase.price}`);
  state.pending.unshift(first);
}

/** The least the next raise may be. */
export function lowestRaise(high: RaiseDecision['high']): number {
  return high ? high.amount + P.RAISE_STEP : P.RAISE_MIN;
}

/** Whether a player could take the card over at their own price and still raise by enough. */
function mayRaise(
  state: GameState,
  { section, cardId }: DirectPurchase,
  playerIndex: number,
  least: number
): boolean {
  const player = state.players[playerIndex];
  return (
    hasRoom(player) &&
    hasDisc(player) &&
    !player.usedSlots.includes('acquire') &&
    mayAcquire(state, player, companyOf(cardId)) &&
    directPrice(state, player, section, cardId) + least <= player.cash
  );
}

/** The question put to the next player in line who may raise, or null when there is none. */
function nextRaiser(
  state: GameState,
  purchase: DirectPurchase,
  line: number[],
  high: RaiseDecision['high']
): RaiseDecision | null {
  const least = lowestRaise(high);
  const at = line.findIndex(index => mayRaise(state, purchase, index, least));
  if (at < 0) return null;
  return {
    kind: 'raise',
    playerIndex: line[at],
    purchase,
    queue: line.slice(at + 1),
    high,
  };
}

function checkRaise(
  state: GameState,
  { playerIndex, purchase, high }: RaiseDecision,
  amount: number
): void {
  if (!Number.isInteger(amount) || amount < P.RAISE_MIN)
    throw new Error(`A raise is at least ${P.RAISE_MIN}`);
  if (amount < lowestRaise(high))
    throw new Error(`A later raise has to be higher by at least ${P.RAISE_STEP}`);
  if (!mayRaise(state, purchase, playerIndex, 0))
    throw new Error('You may not raise now');
  if (!mayRaise(state, purchase, playerIndex, amount))
    throw new Error('You cannot pay your own price and that raise');
}

/** One raise on top of the raiser's own price, or null to let the purchase be. */
export function placeRaise(state: GameState, amount: number | null): void {
  const decision = decisionOf(state, 'raise');
  const { playerIndex, purchase, queue } = decision;
  if (amount !== null) checkRaise(state, decision, amount);
  note(state, playerIndex, amount === null ? '不加价' : `加价 ${amount}`);
  const high = amount === null ? decision.high : { playerIndex, amount };
  const next = nextRaiser(state, purchase, queue, high);
  if (next) {
    state.pending[0] = next;
    return;
  }
  if (high) {
    state.pending[0] = {
      kind: 'answerRaise',
      playerIndex: purchase.buyer,
      purchase,
      raiser: high.playerIndex,
      amount: high.amount,
    };
    return;
  }
  state.pending.shift();
  complete(state, purchase, 0);
}

/** The buyer pays the same extra to the bank, or lets the highest raiser have the card. */
export function answerRaise(state: GameState, match: boolean): void {
  const { purchase, raiser, amount } = decisionOf(state, 'answerRaise');
  const buyer = state.players[purchase.buyer];
  const cost = purchase.price + extrasOf(state, buyer, purchase) + amount;
  if (match && cost > buyer.cash) throw new Error('You cannot match that raise');
  state.pending.shift();
  if (match) complete(state, purchase, amount);
  else letGo(state, purchase, raiser, amount);
}

/** The announced purchase goes through, with `extra` paid to the bank for matching a raise. */
function complete(state: GameState, purchase: DirectPurchase, extra: number): void {
  const { buyer, section, marketIndex, cardId, price, illiquidity, fee } = purchase;
  const player = state.players[buyer];
  if (extra > 0) {
    pay(player, extra);
    note(state, buyer, `跟价，多付 ${extra} 给银行`);
  }
  payRotation(state, buyer, fee);
  if (illiquidity) playSideCard(state, player, 'illiq');
  pay(player, price);
  const what = section === 'flagships' ? '收购龙头' : '溢价收购';
  note(state, buyer, `${what}${nameOf(cardId)}，付 ${price} 现金`);
  removeFromMarket(state, section, marketIndex);
  placeBought(state, buyer, cardId, price);
}

/**
 * The raiser buys the card at their own price and pays the raise to the player who let go.
 * It takes their acquire action and a disc. The one who let go has not acted yet, or, after
 * an exit, has only lost the purchase it allowed.
 */
function letGo(
  state: GameState,
  { buyer, section, marketIndex, cardId, afterExit }: DirectPurchase,
  raiser: number,
  amount: number
): void {
  const seller = state.players[buyer];
  const player = state.players[raiser];
  const price = directPrice(state, player, section, cardId);
  pay(player, price + amount);
  seller.cash += amount;
  if (!afterExit) {
    releaseSlot(state, buyer);
    seller.acquiredThisYear = false;
  }
  player.usedSlots.push('acquire');
  player.acquiredThisYear = true;
  note(
    state,
    buyer,
    `放手，收下 ${amount} 现金，${nameOf(cardId)}归${player.name}`
  );
  removeFromMarket(state, section, marketIndex);
  placeBought(state, raiser, cardId, price);
}

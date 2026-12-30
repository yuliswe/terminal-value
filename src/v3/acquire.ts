import { companyOf, driverIn, driverSpecOf, isCompany } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import {
  cashOut,
  detach,
  drawDrivers,
  holdingOf,
  nameOf,
  note,
  oweShortfall,
  pay,
  takeFromMarket,
} from '#src/v3/effects';
import { placeDebt } from '#src/v3/finance';
import { newHolding } from '#src/v3/holding';
import { moveMultiple } from '#src/v3/macro';
import {
  customersOf,
  debtRoom,
  driverCost,
  hasRoom,
  hasSide,
  mayAcquire,
  mayIssueDebt,
  purchasePrice,
  saleBase,
  skillHolder,
  stageOf,
  supplierOf,
  supplyOf,
} from '#src/v3/rules';
import { decisionOf } from '#src/v3/state';
import type { GameState } from '#src/v3/state';
import { claimSlot, turnOf } from '#src/v3/turn';
import type { DriverType, Holding, Player, Seat, Table } from '#src/v3/types';

/** Removes one card of the wanted driver kind from the hand to the discards. */
export function discardDriver(
  state: GameState,
  player: Player,
  type: DriverType
): void {
  const cardId = driverIn(player.hand, type);
  if (!cardId) throw new Error('You do not hold that driver card');
  player.hand = player.hand.filter(id => id !== cardId);
  state.driverDiscard.push(cardId);
}

/** What a card played along with another action costs this player; most are printed at 0. */
export function sideCardCost(
  table: Pick<Table, 'macro'>,
  seat: Seat,
  type: DriverType
): number {
  return driverCost(table, seat, driverSpecOf(type).cost);
}

/** Plays a driver card along with an exit or a purchase: pays for it and discards it. */
export function playSideCard(
  state: GameState,
  player: Player,
  type: DriverType
): void {
  pay(player, sideCardCost(state, player, type));
  discardDriver(state, player, type);
}

/** 协同: 3 cash for every supplied need among your companies that involves the new one. */
function synergyLinks(player: Player, holding: Holding): number {
  return supplyOf(player, holding).own + customersOfNeeds(player, holding);
}

function customersOfNeeds(player: Player, supplier: Holding): number {
  return customersOf(player, supplier).reduce(
    (count, customer) =>
      count +
      companyOf(customer.cardId).needs.filter(
        need => supplierOf(player, customer, need) === supplier
      ).length,
    0
  );
}

function acquireEffect(
  state: GameState,
  playerIndex: number,
  holding: Holding
): void {
  const player = state.players[playerIndex];
  const card = companyOf(holding.cardId);
  switch (card.acquire) {
    case 'cash':
      player.cash += 5;
      break;
    case 'draw':
      drawDrivers(state, playerIndex, 2);
      break;
    case 'grow':
      holding.freeReinvest = true;
      break;
    case 'hype':
      moveMultiple(state, card.industry, 1);
      break;
    case 'market':
      if (state.market.some(Boolean))
        state.pending.unshift({ kind: 'pickMarket', playerIndex });
      break;
    case 'lender': {
      const room = player.holdings.some(
        held => debtRoom(state, player, held) > 0
      );
      if (mayIssueDebt(state, player) && room)
        state.pending.unshift({ kind: 'lender', playerIndex });
      break;
    }
    case 'synergy':
      player.cash += 3 * synergyLinks(player, holding);
      break;
    case 'dividend':
      player.cash += Math.ceil(Math.max(card.cashFlow, 0) / 2);
      break;
    // A flagship sets nothing off.
    case null:
      break;
  }
}

/** Checks everything about a buyer but the money: room for the company and philosophy. */
export function checkBuyer(state: GameState, player: Player, cardId: string): void {
  if (!hasRoom(player)) throw new Error('You have no room for another company');
  if (!mayAcquire(state, player, companyOf(cardId)))
    throw new Error('Your philosophy does not allow buying that company now');
}

/**
 * Puts a company just bought in front of its buyer, who has paid for it: the multiple goes
 * up a cell and everything a purchase sets off happens. The price is what it counts as
 * having cost.
 */
export function placeBought(
  state: GameState,
  playerIndex: number,
  cardId: string,
  price: number
): void {
  const player = state.players[playerIndex];
  const card = companyOf(cardId);
  const hot = state.multiples[card.industry] > state.bases[card.industry];
  const holding = newHolding(cardId, price);
  player.holdings.push(holding);
  moveMultiple(state, card.industry, 1);
  for (const [index, other] of state.players.entries()) {
    const sector = skillHolder(other, 'sector');
    if (index !== playerIndex && sector)
      if (companyOf(sector.cardId).industry === card.industry) other.cash += 3;
  }
  if (hot && hasSide(player, 'MOM')) player.cash += P.MOM_CASH;
  acquireEffect(state, playerIndex, holding);
}

/** Pays what buying right after an exit costs on top. */
export function payRotation(state: GameState, playerIndex: number, fee: number): void {
  if (fee === 0) return;
  pay(state.players[playerIndex], fee);
  note(state, playerIndex, `资产轮动，多付 ${fee} 现金`);
}

/** Uses up the purchase an exit allowed, or else spends the turn on the acquire action. */
export function claimPurchase(state: GameState, playerIndex: number): void {
  const turn = turnOf(state, playerIndex);
  if (turn.freeAcquire) {
    turn.freeAcquire = false;
    return;
  }
  claimSlot(state, playerIndex, 'acquire').closed = true;
  state.players[playerIndex].acquiredThisYear = true;
}

/**
 * Buys a company from hand: the acquire action, or the one purchase an exit allows.
 * Conditions and discounts read the multiple before the purchase moves it.
 */
export function acquireFromHand(
  state: GameState,
  playerIndex: number,
  cardId: string,
  illiquidity = false
): void {
  const turn = turnOf(state, playerIndex);
  const player = state.players[playerIndex];
  if (!player.hand.includes(cardId) || !isCompany(cardId))
    throw new Error('That company card is not in your hand');
  const card = companyOf(cardId);
  checkBuyer(state, player, cardId);
  const price = purchasePrice(state, player, card, illiquidity);
  const cardCost = illiquidity ? sideCardCost(state, player, 'illiq') : 0;
  const fee = turn.freeAcquire ? turn.freeAcquireFee : 0;
  if (price + cardCost + fee > player.cash) throw new Error('Not enough cash');

  claimPurchase(state, playerIndex);
  payRotation(state, playerIndex, fee);
  if (illiquidity) playSideCard(state, player, 'illiq');
  player.hand = player.hand.filter(id => id !== cardId);
  player.cash -= price;
  note(state, playerIndex, `以 ${price} 现金收购${card.name}`);
  placeBought(state, playerIndex, cardId, price);
}

/** 捡漏: take a card of the company section straight into hand, or null to leave the market alone. */
export function pickMarket(state: GameState, marketIndex: number | null): void {
  const { playerIndex } = decisionOf(state, 'pickMarket');
  if (marketIndex !== null) {
    const cardId = takeFromMarket(state, 'companies', marketIndex, playerIndex);
    note(state, playerIndex, `捡漏：从公开市场拿走${nameOf(cardId)}`);
  }
  state.pending.shift();
}

/** 授信: issue debt on one of your companies without spending an action, or null to decline. */
export function useLender(state: GameState, cardId: string | null): void {
  const { playerIndex } = decisionOf(state, 'lender');
  if (cardId !== null) placeDebt(state, playerIndex, cardId);
  state.pending.shift();
}

/** The lowest offer a hostile bidder may make for the company. */
export function hostileFloor(
  table: Table,
  owner: Seat,
  holding: Holding
): number {
  const { industry } = companyOf(holding.cardId);
  const multiple = Math.min(
    P.MMAX,
    table.multiples[industry] + P.HOST_COLS * P.MSTEP
  );
  return Math.max(1, saleBase(owner, holding)) * multiple;
}

/** What each poison pill marker beyond the first adds to the offer. */
export function pillStep(owner: Seat, holding: Holding): number {
  return 2 * Math.max(1, saleBase(owner, holding));
}

/** How many poison pill markers the owner has to put down to refuse this offer. */
export function pillMarkersFor(
  table: Table,
  owner: Seat,
  holding: Holding,
  offer: number
): number {
  const extra = offer - hostileFloor(table, owner, holding);
  return Math.min(P.PILL_MAX, 1 + Math.floor(extra / pillStep(owner, holding)));
}

/** What a company must be for a 恶意收购 card to be played on it. */
function checkTarget(state: GameState, target: Holding): void {
  const { industry } = companyOf(target.cardId);
  const stage = stageOf(target);
  if (stage !== 'M' && stage !== 'D')
    throw new Error('Only mature and declining companies can be taken over');
  if (target.age < 1)
    throw new Error('Its owner has not held it through a settlement yet');
  if (target.pillMarkers > 0)
    throw new Error('A poison pill protects that company');
  if (state.multiples[industry] >= state.bases[industry])
    throw new Error('Its industry multiple is not below its baseline');
}

/**
 * The acquire action spent with a 恶意收购 card on a company in front of another player.
 * The owner then accepts the offer or defends with a poison pill.
 */
export function hostileOffer(
  state: GameState,
  playerIndex: number,
  args: { owner: number; cardId: string; offer: number }
): void {
  const { owner, cardId, offer } = args;
  const player = state.players[playerIndex];
  if (owner === playerIndex) throw new Error('That company is already yours');
  const target = holdingOf(state.players[owner], cardId);
  checkTarget(state, target);
  if (!hasRoom(player)) throw new Error('You have no room for another company');
  if (!mayAcquire(state, player, companyOf(cardId)))
    throw new Error('Your philosophy does not allow buying that company now');
  if (!Number.isInteger(offer) || offer < hostileFloor(state, state.players[owner], target))
    throw new Error('The offer is below the minimum');
  if (offer + sideCardCost(state, player, 'raid') > player.cash)
    throw new Error('Not enough cash');
  const pillMarkers = pillMarkersFor(state, state.players[owner], target, offer);
  claimSlot(state, playerIndex, 'acquire').closed = true;
  playSideCard(state, player, 'raid');
  player.acquiredThisYear = true;
  note(state, playerIndex, `打出「恶意收购」，出价 ${offer} 收购${nameOf(cardId)}`);
  state.pending.unshift({
    kind: 'takeover',
    playerIndex: owner,
    attacker: playerIndex,
    cardId,
    offer,
    pillMarkers,
  });
}

/** Swaps a 恶意收购 card in hand for the top driver card; it takes no action. */
export function discardRaid(state: GameState, playerIndex: number): void {
  turnOf(state, playerIndex);
  discardDriver(state, state.players[playerIndex], 'raid');
  drawDrivers(state, playerIndex, 1);
  note(state, playerIndex, '弃掉「恶意收购」，抽 1 张驱动牌');
}

/** The owner sells at the offered price, or keeps the company under a poison pill. */
export function answerTakeover(state: GameState, accept: boolean): void {
  const decision = decisionOf(state, 'takeover');
  const { playerIndex: ownerIndex, attacker, cardId, offer, pillMarkers } = decision;
  const owner = state.players[ownerIndex];
  const buyer = state.players[attacker];
  state.pending.shift();
  if (!accept) {
    holdingOf(owner, cardId).pillMarkers += pillMarkers;
    note(
      state,
      ownerIndex,
      `${nameOf(cardId)}启动毒丸，放 ${pillMarkers} 个毒丸标记`
    );
    return;
  }
  // Nothing has changed on the table since the offer was checked against this.
  const lowestOffer = hostileFloor(state, owner, holdingOf(owner, cardId));
  const holding = detach(state, ownerIndex, cardId);
  buyer.cash -= offer;
  cashOut(owner, holding, offer);
  oweShortfall(owner);
  // It arrives as a newly bought company; the other markers travel with it.
  Object.assign(holding, {
    isNew: true,
    age: 0,
    raisedHere: false,
    pricePaid: offer,
    lowestOffer,
    stepsThisYear: 0,
    skillUsedThisYear: false,
    freeReinvest: false,
  });
  delete holding.ask;
  buyer.holdings.push(holding);
  moveMultiple(state, companyOf(cardId).industry, 1);
  note(state, ownerIndex, `接受报价，${nameOf(cardId)}易主`);
}

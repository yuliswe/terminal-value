import { P } from '#src/v3/data/params';
import { drawDriver } from '#src/v3/decks';
import { drawDrivers, nameOf, note, takeFromMarket } from '#src/v3/effects';
import { skillHolder } from '#src/v3/rules';
import { decisionOf } from '#src/v3/state';
import type { GameState } from '#src/v3/state';
import { claimSlot } from '#src/v3/turn';

function marketCard(state: GameState, marketIndex: number): string {
  const cardId = state.market[marketIndex];
  if (!cardId) throw new Error('No card in that market slot');
  return cardId;
}

/** The researcher ends up with the card (or its price) and draws the one driver card. */
function closeMarketResearch(
  state: GameState,
  initiator: number,
  marketIndex: number,
  winner: number
): void {
  const cardId = takeFromMarket(state, marketIndex, winner);
  drawDrivers(state, initiator, 1);
  note(state, winner, `从公开市场拿走${nameOf(cardId)}`);
  state.pending.shift();
}

/**
 * Research, first option: name a company card in the public market. Every other player
 * then gets one chance, clockwise, to bid for it.
 */
export function researchMarket(
  state: GameState,
  playerIndex: number,
  marketIndex: number
): void {
  marketCard(state, marketIndex);
  claimSlot(state, playerIndex, 'research').closed = true;
  const count = state.players.length;
  const [first, ...queue] = Array.from(
    { length: count - 1 },
    (_, offset) => (playerIndex + 1 + offset) % count
  );
  state.pending.unshift({
    kind: 'bid',
    playerIndex: first,
    initiator: playerIndex,
    marketIndex,
    queue,
    high: null,
  });
}

/** A bid of at least 10 that beats the bids before it, or null to stay out. */
export function placeBid(state: GameState, amount: number | null): void {
  const decision = decisionOf(state, 'bid');
  const { initiator, marketIndex, queue } = decision;
  let { high } = decision;
  if (amount !== null) {
    const bidder = state.players[decision.playerIndex];
    if (!Number.isInteger(amount) || amount < P.BID_MIN)
      throw new Error(`A bid is at least ${P.BID_MIN}`);
    if (high && amount <= high.amount)
      throw new Error('A later bid has to be higher than the one before');
    if (amount > bidder.cash) throw new Error('You cannot pay that bid now');
    high = { playerIndex: decision.playerIndex, amount };
    note(state, decision.playerIndex, `出价 ${amount} 竞购`);
  }
  const [next, ...rest] = queue;
  if (next !== undefined) {
    state.pending[0] = { ...decision, playerIndex: next, queue: rest, high };
    return;
  }
  if (!high) {
    closeMarketResearch(state, initiator, marketIndex, initiator);
    return;
  }
  state.pending[0] = {
    kind: 'answerBid',
    playerIndex: initiator,
    marketIndex,
    bidder: high.playerIndex,
    amount: high.amount,
  };
}

/** The researcher pays the same to the bank and keeps the card, or takes the bidder's money. */
export function answerBid(state: GameState, match: boolean): void {
  const { playerIndex, marketIndex, bidder, amount } = decisionOf(
    state,
    'answerBid'
  );
  const researcher = state.players[playerIndex];
  if (match) {
    if (amount > researcher.cash) throw new Error('You cannot match that bid');
    researcher.cash -= amount;
    note(state, playerIndex, `跟价 ${amount}，把牌留下`);
    closeMarketResearch(state, playerIndex, marketIndex, playerIndex);
    return;
  }
  state.players[bidder].cash -= amount;
  researcher.cash += amount;
  note(state, playerIndex, `放手，收下 ${amount} 现金`);
  closeMarketResearch(state, playerIndex, marketIndex, bidder);
}

/** Research, second option: draw three driver cards and keep two (four and three with 投研). */
export function researchDeck(state: GameState, playerIndex: number): void {
  claimSlot(state, playerIndex, 'research').closed = true;
  const extra = skillHolder(state.players[playerIndex], 'research') ? 1 : 0;
  const options: string[] = [];
  for (let i = 0; i < 3 + extra; i++) {
    const cardId = drawDriver(state);
    if (cardId) options.push(cardId);
  }
  const keep = Math.min(2 + extra, options.length);
  state.pending.unshift({ kind: 'keep', playerIndex, options, keep });
}

export function keepCards(state: GameState, cardIds: string[]): void {
  const { playerIndex, options, keep } = decisionOf(state, 'keep');
  const chosen = new Set(cardIds);
  const known = cardIds.every(id => options.includes(id));
  if (cardIds.length !== keep || chosen.size !== keep || !known)
    throw new Error(`Keep exactly ${keep} of the cards drawn`);
  state.players[playerIndex].hand.push(...cardIds);
  state.driverDiscard.push(...options.filter(id => !chosen.has(id)));
  note(state, playerIndex, `从驱动牌库抽 ${options.length} 张，留 ${keep} 张`);
  state.pending.shift();
}

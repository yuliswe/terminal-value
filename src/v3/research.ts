import { cardNameOf } from '#src/v3/cards';
import { INDUSTRY_NAME } from '#src/v3/data/names';
import { P } from '#src/v3/data/params';
import { drawDriver } from '#src/v3/decks';
import { drawDrivers, marketCard, nameOf, note, takeFromMarket } from '#src/v3/effects';
import { isStake, OPENING_NAME, putMoney } from '#src/v3/reports';
import { INDUSTRIES, skillHolder } from '#src/v3/rules';
import { decisionOf } from '#src/v3/state';
import type { Decision, GameState } from '#src/v3/state';
import { claimSlot, turnOf } from '#src/v3/turn';
import type {
  Industry,
  MarketSection,
  Player,
  Report,
  ReportDirection,
} from '#src/v3/types';

type OnOffer = Pick<
  Extract<Decision, { kind: 'bid' }>,
  'section' | 'marketIndex'
>;

function takenText(section: MarketSection, cardId: string): string {
  return section === 'drivers'
    ? `从公开市场拿走「${cardNameOf(cardId)}」`
    : `从公开市场拿走${nameOf(cardId)}`;
}

/** The researcher ends up with the card (or its price) and draws the one driver card. */
function closeMarketResearch(
  state: GameState,
  initiator: number,
  { section, marketIndex }: OnOffer,
  winner: number
): void {
  const cardId = takeFromMarket(state, section, marketIndex, winner);
  drawDrivers(state, initiator, 1);
  note(state, winner, takenText(section, cardId));
  state.pending.shift();
}

/**
 * Research from the public market: name a company or a driver card. Every other player then
 * gets one chance, clockwise, to bid for it.
 */
export function researchMarket(
  state: GameState,
  playerIndex: number,
  marketIndex: number,
  section: MarketSection = 'companies'
): void {
  marketCard(state, section, marketIndex);
  if (section === 'flagships') throw new Error('A flagship cannot be researched');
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
    section,
    marketIndex,
    queue,
    high: null,
  });
}

/** A bid of at least 10, and at least 5 above the bid before it, or null to stay out. */
export function placeBid(state: GameState, amount: number | null): void {
  const decision = decisionOf(state, 'bid');
  const { initiator, section, marketIndex, queue } = decision;
  let { high } = decision;
  if (amount !== null) {
    const bidder = state.players[decision.playerIndex];
    if (!Number.isInteger(amount) || amount < P.BID_MIN)
      throw new Error(`A bid is at least ${P.BID_MIN}`);
    if (high && amount < high.amount + P.BID_STEP)
      throw new Error(
        `A later bid has to be higher than the one before by at least ${P.BID_STEP}`
      );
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
    closeMarketResearch(state, initiator, decision, initiator);
    return;
  }
  state.pending[0] = {
    kind: 'answerBid',
    playerIndex: initiator,
    section,
    marketIndex,
    bidder: high.playerIndex,
    amount: high.amount,
  };
}

/** The researcher pays the same to the bank and keeps the card, or takes the bidder's money. */
export function answerBid(state: GameState, match: boolean): void {
  const decision = decisionOf(state, 'answerBid');
  const { playerIndex, bidder, amount } = decision;
  const researcher = state.players[playerIndex];
  if (match) {
    if (amount > researcher.cash) throw new Error('You cannot match that bid');
    researcher.cash -= amount;
    note(state, playerIndex, `跟价 ${amount}，把牌留下`);
    closeMarketResearch(state, playerIndex, decision, playerIndex);
    return;
  }
  state.players[bidder].cash -= amount;
  researcher.cash += amount;
  note(state, playerIndex, `放手，收下 ${amount} 现金`);
  closeMarketResearch(state, playerIndex, decision, bidder);
}

/** Research from the deck: draw three driver cards and keep two (four and three with 投研). */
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

export type ReportOpening = {
  /** The card put face down; any card in hand will do. */
  cardId: string;
  industry: Industry;
  direction: ReportDirection;
  stake: number;
};

/** Why the report cannot be opened as described, or null. Whose turn it is is not asked here. */
export function openingBlock(
  state: Pick<GameState, 'reports' | 'multiples'>,
  player: Pick<Player, 'hand' | 'cash'>,
  { cardId, industry, direction, stake }: ReportOpening
): string | null {
  if (!player.hand.includes(cardId)) return 'That card is not in your hand';
  if (!INDUSTRIES.includes(industry)) return 'No such industry';
  if (direction !== 'short' && direction !== 'long') return 'No such direction';
  if (!isStake(stake)) return 'A stake is 4, 8 or 12';
  if (stake > player.cash) return 'Not enough cash';
  if (state.reports.some(report => report.direction === direction))
    return 'A report of that direction has been opened this year';
  const end = direction === 'short' ? P.MMIN : P.MMAX;
  return state.multiples[industry] === end
    ? 'That multiple is at the end of its track'
    : null;
}

/** The other players who can put the smallest stake down, clockwise from the opener's left. */
function followersOf(state: GameState, opener: number): number[] {
  const count = state.players.length;
  return Array.from(
    { length: count - 1 },
    (_, offset) => (opener + 1 + offset) % count
  ).filter(index => state.players[index].cash >= P.STAKES[0]);
}

/**
 * Research with a report: put a card face down as a report on an industry, with money on
 * it. No cards are taken; the others say at once whether they follow.
 */
export function openReport(
  state: GameState,
  playerIndex: number,
  { cardId, industry, direction, stake }: ReportOpening
): void {
  turnOf(state, playerIndex);
  const player = state.players[playerIndex];
  const block = openingBlock(state, player, { cardId, industry, direction, stake });
  if (block) throw new Error(block);
  claimSlot(state, playerIndex, 'research').closed = true;
  player.hand = player.hand.filter(id => id !== cardId);
  const report: Report = {
    opener: playerIndex,
    cardId,
    industry,
    direction,
    stakes: [],
    cells: 0,
    moved: 0,
  };
  state.reports.push(report);
  const claim = `${OPENING_NAME[direction]}${INDUSTRY_NAME[industry]}`;
  note(state, playerIndex, `起手：扣一张牌${claim}，押 ${stake}`);
  putMoney(state, report, { playerIndex, amount: stake });
  const [first, ...queue] = followersOf(state, playerIndex);
  if (first === undefined) return;
  state.pending.unshift({
    kind: 'follow',
    playerIndex: first,
    reportIndex: state.reports.length - 1,
    queue,
  });
}

/** Puts 4, 8 or 12 on the report just opened, or null to stay out. Everyone answers once. */
export function followReport(state: GameState, amount: number | null): void {
  const decision = decisionOf(state, 'follow');
  const { playerIndex, reportIndex, queue } = decision;
  if (amount !== null) {
    if (!isStake(amount)) throw new Error('A stake is 4, 8 or 12');
    if (amount > state.players[playerIndex].cash) throw new Error('Not enough cash');
    note(state, playerIndex, `跟 ${amount}`);
    putMoney(state, state.reports[reportIndex], { playerIndex, amount });
  } else note(state, playerIndex, '不跟');
  const [next, ...rest] = queue;
  if (next === undefined) state.pending.shift();
  else state.pending[0] = { ...decision, playerIndex: next, queue: rest };
}

import { cardName, companyOf } from '#src/game/cards';
import { MULTIPLE_MAX, MULTIPLE_MIN, NOL_BONUS } from '#src/game/constants';
import { shuffled } from '#src/game/rng';
import { isGrownUp } from '#src/game/rules';
import type {
  GameState,
  Holding,
  Industry,
  LogEntry,
  Player,
} from '#src/game/types';

const LOG_LIMIT = 300;

/** Helpers that change a draft copy of the state. They never see the live state. */

export function addLog(
  draft: GameState,
  playerIndex: number | null,
  text: string,
  kind: LogEntry['kind'] = 'action'
): void {
  draft.log.push({ year: draft.year, playerIndex, text, kind });
  if (draft.log.length > LOG_LIMIT)
    draft.log.splice(0, draft.log.length - LOG_LIMIT);
}

export function drawCard(draft: GameState): string | undefined {
  if (draft.deck.length === 0 && draft.discard.length > 0) {
    const reshuffled = shuffled(draft.discard, draft.rng);
    draft.deck = reshuffled.items;
    draft.rng = reshuffled.seed;
    draft.discard = [];
  }
  return draft.deck.pop();
}

export function drawToHand(
  draft: GameState,
  player: Player,
  count: number
): number {
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    const cardId = drawCard(draft);
    if (!cardId) break;
    player.hand.push(cardId);
    drawn++;
  }
  return drawn;
}

/** Multiples stop moving once the end of the game has been triggered. */
export function moveMultiple(
  draft: GameState,
  industry: Industry,
  delta: number
): void {
  if (draft.trigger !== null) return;
  const moved = draft.multiples[industry] + delta;
  draft.multiples[industry] = Math.max(
    MULTIPLE_MIN,
    Math.min(MULTIPLE_MAX, moved)
  );
}

export function removeFromHand(player: Player, cardId: string): void {
  const index = player.hand.indexOf(cardId);
  if (index >= 0) player.hand.splice(index, 1);
}

export function newHolding(cardId: string, paid: number): Holding {
  return {
    cardId,
    growth: 0,
    efficiency: 0,
    impairment: 0,
    riskMod: 0,
    moat: companyOf(cardId).skill === 'moat',
    restructured: false,
    isNew: true,
    paid,
  };
}

/** Places growth markers and fires the once-only effects of filling the track. */
export function placeGrowth(args: {
  draft: GameState;
  playerIndex: number;
  holding: Holding;
  count: number;
}): number {
  const { draft, playerIndex, holding, count } = args;
  const player = draft.players[playerIndex];
  const card = companyOf(holding.cardId);
  const wasGrownUp = isGrownUp(holding);
  const placed = Math.max(0, Math.min(count, card.growthCap - holding.growth));
  holding.growth += placed;
  if (!wasGrownUp && isGrownUp(holding)) {
    addLog(draft, playerIndex, `${card.name} 长大了，风险 −1`);
    if (card.skill === 'employeeOptions') player.dilution += 1;
    if (card.skill === 'netOperatingLosses') player.cash += NOL_BONUS;
    if (card.skill === 'operatingLeverage') holding.efficiency += 1;
  }
  return placed;
}

export function discardHolding(
  draft: GameState,
  player: Player,
  cardId: string
): void {
  player.holdings = player.holdings.filter(
    holding => holding.cardId !== cardId
  );
  draft.discard.push(cardId);
}

export function describeCards(cardIds: string[]): string {
  return cardIds.map(cardName).join('、');
}

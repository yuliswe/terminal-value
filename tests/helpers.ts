import { cardOf } from '#src/game/cards';
import { COMPANIES } from '#src/game/data/companies';
import { newHolding } from '#src/game/draft';
import { actingPlayer, applyAction } from '#src/game/engine';
import { createGame } from '#src/game/setup';
import type {
  Action,
  DriverType,
  GameState,
  Holding,
  Philosophies,
} from '#src/game/types';

export function companyId(name: string): string {
  const card = COMPANIES.find(company => company.name === name);
  if (!card) throw new Error(`No company called ${name}`);
  return card.id;
}

export function driverId(type: DriverType, copy = 1): string {
  return cardOf(`d-${type}-${copy}`).id;
}

export function newGame(playerCount = 4, seed = 1): GameState {
  const players = Array.from({ length: playerCount }, (_, index) => ({
    id: `p${index}`,
    name: `玩家${index + 1}`,
    isBot: false,
  }));
  return createGame({ players, seed });
}

/** Takes a card out of every pile and hand, so it can be placed by a test. */
function pull(state: GameState, cardId: string): void {
  state.deck = state.deck.filter(id => id !== cardId);
  state.discard = state.discard.filter(id => id !== cardId);
  state.market = state.market.map(id => (id === cardId ? null : id));
  for (const player of state.players) {
    player.hand = player.hand.filter(id => id !== cardId);
    player.holdings = player.holdings.filter(h => h.cardId !== cardId);
  }
}

export function withHand(
  state: GameState,
  playerIndex: number,
  cardIds: string[]
): GameState {
  const next = structuredClone(state);
  for (const cardId of cardIds) pull(next, cardId);
  next.players[playerIndex].hand = [...cardIds];
  return next;
}

/** Gives a player a company that is already past its lock-up year. */
export function withHolding(
  state: GameState,
  playerIndex: number,
  name: string,
  patch: Partial<Holding> = {}
): GameState {
  const next = structuredClone(state);
  const cardId = companyId(name);
  pull(next, cardId);
  next.players[playerIndex].holdings.push({
    ...newHolding(cardId, 0),
    isNew: false,
    ...patch,
  });
  return next;
}

export function withPlayer(
  state: GameState,
  playerIndex: number,
  patch: { cash?: number; debt?: number; dilution?: number; exits?: number },
  philosophies: Philosophies = {}
): GameState {
  const next = structuredClone(state);
  Object.assign(next.players[playerIndex], patch);
  Object.assign(next.players[playerIndex].philosophies, philosophies);
  return next;
}

/** Applies a move for whoever the game is waiting on. */
export function act(state: GameState, action: Action): GameState {
  return applyAction(state, actingPlayer(state)!, action);
}

/** Every remaining player passes until the year-end settlement has started. */
export function passUntilSettlement(state: GameState): GameState {
  let next = state;
  while (next.phase === 'playing' && next.year === state.year) {
    const player = next.players[next.turn.playerIndex];
    const { stage } = next.turn;
    if (stage.kind === 'claim') {
      next = act(next, { type: 'skipClaim' });
      continue;
    }
    const slot = (
      ['research', 'acquire', 'operate', 'finance', 'exit'] as const
    ).find(candidate => !player.usedSlots.includes(candidate))!;
    next = act(next, { type: 'pass', slot });
  }
  return next;
}

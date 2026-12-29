import { shuffled } from '#src/v3/rng';
import type { GameState } from '#src/v3/state';
import type { MilestoneId } from '#src/v3/types';

function refill<T>(
  state: GameState,
  deck: T[],
  discard: T[]
): { deck: T[]; discard: T[] } {
  if (deck.length > 0 || discard.length === 0) return { deck, discard };
  const mixed = shuffled(discard, state.rng);
  state.rng = mixed.seed;
  return { deck: mixed.items, discard: [] };
}

/** Takes the top company card, reshuffling the discards when the deck runs out. */
export function drawCompany(state: GameState): string | null {
  const piles = refill(state, state.companyDeck, state.companyDiscard);
  state.companyDeck = piles.deck;
  state.companyDiscard = piles.discard;
  return state.companyDeck.pop() ?? null;
}

export function drawDriver(state: GameState): string | null {
  const piles = refill(state, state.driverDeck, state.driverDiscard);
  state.driverDeck = piles.deck;
  state.driverDiscard = piles.discard;
  return state.driverDeck.pop() ?? null;
}

export function drawMilestone(state: GameState): MilestoneId | null {
  const piles = refill(state, state.milestoneDeck, state.milestoneDiscard);
  state.milestoneDeck = piles.deck;
  state.milestoneDiscard = piles.discard;
  return state.milestoneDeck.pop() ?? null;
}

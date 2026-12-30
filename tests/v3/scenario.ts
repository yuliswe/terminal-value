import { DRIVER_CARDS, companyNamed } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { applyAction, awaitedPlayer } from '#src/v3/game';
import type { Action } from '#src/v3/game';
import { newHolding } from '#src/v3/holding';
import { createGame } from '#src/v3/setup';
import { newTurn } from '#src/v3/state';
import type { GameState } from '#src/v3/state';
import type {
  DriverType,
  Holding,
  MacroId,
  MilestoneId,
  SideId,
} from '#src/v3/types';

/** Everything lying in the driver and flagship sections goes back to its pile. */
function clearSections(state: GameState): void {
  const lying = (cards: (string | null)[]): string[] =>
    cards.filter((cardId): cardId is string => cardId !== null);
  state.driverDeck.push(...lying(state.driverMarket));
  state.driverMarket = state.driverMarket.map(() => null);
  state.flagshipDeck.push(...lying(state.flagshipMarket));
  state.flagshipMarket = state.flagshipMarket.map(() => null);
}

/**
 * A table in the first year with nothing on it: no companies, empty hands, an empty
 * market in all three sections, 100 cash each, a calm macro card and every multiple on its baseline.
 */
export function scenario(playerCount = 2, cash = 100): GameState {
  const players = Array.from({ length: playerCount }, (_, index) => ({
    id: `p${index}`,
    name: `玩家${index + 1}`,
    isBot: false,
  }));
  const state = createGame({ players, seed: 5 });
  const founders = state.pending.flatMap(decision =>
    decision.kind === 'founder' ? decision.options : []
  );
  state.companyDeck.push(...founders);
  state.companyDeck.push(...state.market.filter((id): id is string => id !== null));
  state.market = state.market.map(() => null);
  clearSections(state);
  for (const player of state.players) {
    state.driverDeck.push(...player.hand);
    player.hand = [];
    player.cash = cash;
  }
  state.macroDeck.push(state.macro);
  state.macroDeck = state.macroDeck.filter(id => id !== 'calm');
  state.macro = 'calm';
  state.multiples = { ...P.BASE };
  state.bases = { ...P.BASE };
  state.rate = 0;
  state.taxCredit = false;
  state.regulation = false;
  state.pending = [];
  state.phase = 'playing';
  state.turn = newTurn(0);
  return state;
}

function takeCompany(state: GameState, name: string): string {
  const { id } = companyNamed(name);
  state.companyDeck = state.companyDeck.filter(cardId => cardId !== id);
  state.companyDiscard = state.companyDiscard.filter(cardId => cardId !== id);
  state.market = state.market.map(cardId => (cardId === id ? null : cardId));
  state.flagshipDeck = state.flagshipDeck.filter(cardId => cardId !== id);
  state.flagshipMarket = state.flagshipMarket.map(cardId => (cardId === id ? null : cardId));
  for (const player of state.players) {
    player.hand = player.hand.filter(cardId => cardId !== id);
    player.holdings = player.holdings.filter(holding => holding.cardId !== id);
  }
  return id;
}

/** Puts a company in front of a player as one bought in an earlier year. */
export function give(
  state: GameState,
  playerIndex: number,
  name: string,
  changes: Partial<Holding> = {}
): Holding {
  const cardId = takeCompany(state, name);
  const holding = { ...newHolding(cardId), isNew: false, age: 1, ...changes };
  state.players[playerIndex].holdings.push(holding);
  return holding;
}

/** Puts a company card into a player's hand. */
export function dealCompany(state: GameState, playerIndex: number, name: string): string {
  const cardId = takeCompany(state, name);
  state.players[playerIndex].hand.push(cardId);
  return cardId;
}

export function dealDriver(
  state: GameState,
  playerIndex: number,
  type: DriverType
): string {
  const cardId = state.driverDeck.find(
    id => DRIVER_CARDS.find(card => card.id === id)?.type === type
  );
  if (!cardId) throw new Error(`No ${type} card left in the deck`);
  state.driverDeck = state.driverDeck.filter(id => id !== cardId);
  state.players[playerIndex].hand.push(cardId);
  return cardId;
}

export function showInMarket(state: GameState, marketIndex: number, name: string): string {
  const cardId = takeCompany(state, name);
  state.market[marketIndex] = cardId;
  return cardId;
}

export function showFlagship(state: GameState, marketIndex: number, name: string): string {
  const cardId = takeCompany(state, name);
  state.flagshipMarket[marketIndex] = cardId;
  return cardId;
}

/** Lays a driver card of this kind out in the driver section. */
export function showDriver(state: GameState, marketIndex: number, type: DriverType): string {
  const cardId = dealDriver(state, 0, type);
  state.players[0].hand = state.players[0].hand.filter(id => id !== cardId);
  state.driverMarket[marketIndex] = cardId;
  return cardId;
}

export function setMacro(state: GameState, macro: MacroId): void {
  state.macroDeck = state.macroDeck.filter(id => id !== macro);
  if (!state.macroDeck.includes(state.macro)) state.macroDeck.push(state.macro);
  state.macro = macro;
}

export function withSides(state: GameState, playerIndex: number, ...sides: SideId[]): void {
  state.players[playerIndex].sides.push(...sides);
}

/** The id of a company card, by its name. */
export function id(name: string): string {
  return companyNamed(name).id;
}

/** Applies an action for whoever the game is waiting for. */
export function step(state: GameState, action: Action): GameState {
  const index = awaitedPlayer(state);
  if (index === null) throw new Error('The game is over');
  return applyAction(state, index, action);
}

/** Applies a series of actions, each by whoever the game is then waiting for. */
export function play(state: GameState, ...actions: Action[]): GameState {
  return actions.reduce(step, state);
}

/** Everyone asked for an offer stays out, so the bank buys the company on sale. */
export function noOffers(state: GameState): GameState {
  let current = state;
  while (current.pending[0]?.kind === 'offer')
    current = step(current, { kind: 'offer', amount: null });
  return current;
}

/** Sells a company with nobody offering more than the bank, whoever is asked. */
export function sellToBank(
  state: GameState,
  cardId: string,
  controlPremium = false
): GameState {
  return noOffers(step(state, { kind: 'sell', cardId, controlPremium }));
}

/** Everyone passes on whatever they have left until the settlement starts. */
export function passToSettlement(state: GameState): GameState {
  let current = state;
  const slots = ['research', 'acquire', 'operate', 'finance', 'exit'] as const;
  while (current.phase === 'playing' && current.pending.length === 0) {
    const { turn } = current;
    if (!turn) break;
    if (turn.slot === null) {
      const used = current.players[turn.playerIndex].usedSlots;
      const slot = slots.find(candidate => !used.includes(candidate));
      if (!slot) throw new Error('No slot left to pass on');
      current = step(current, { kind: 'pass', slot });
    }
    const { year } = current;
    current = step(current, { kind: 'endTurn' });
    if (current.year !== year) break;
  }
  return current;
}

/** Lays the named milestones out as the three of this game. */
export function showMilestones(state: GameState, ...ids: MilestoneId[]): void {
  state.milestoneRow = ids;
}

/** Plays the year out with passes and stops at the first decision of the settlement, if any. */
export function settle(state: GameState, year = 2): GameState {
  state.year = year;
  return passToSettlement(state);
}

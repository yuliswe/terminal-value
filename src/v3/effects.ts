import { companyOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { skillHolder } from '#src/v3/rules';
import { drawCompany, drawDriver } from '#src/v3/decks';
import type { GameState, LogEntry } from '#src/v3/state';
import type { Holding, Player, SkillId } from '#src/v3/types';

export function note(
  state: GameState,
  playerIndex: number | null,
  text: string,
  kind: LogEntry['kind'] = 'action'
): void {
  state.log.push({ year: state.year, playerIndex, text, kind });
}

export function nameOf(cardId: string): string {
  return companyOf(cardId).name;
}

export function holdingOf(player: Player, cardId: string): Holding {
  const holding = player.holdings.find(held => held.cardId === cardId);
  if (!holding) throw new Error(`${player.name} does not own ${cardId}`);
  return holding;
}

/** Pays cash out of hand; never more than the player has. */
export function pay(player: Player, amount: number, on?: Holding): void {
  if (amount > player.cash) throw new Error('Not enough cash');
  player.cash -= amount;
  // A company bought this year scores at what was spent on it if the game ends this year.
  if (on?.isNew) on.paid += amount;
}

export function drawDrivers(
  state: GameState,
  playerIndex: number,
  count: number
): string[] {
  const drawn: string[] = [];
  for (let i = 0; i < count; i++) {
    const cardId = drawDriver(state);
    if (!cardId) break;
    drawn.push(cardId);
  }
  state.players[playerIndex].hand.push(...drawn);
  return drawn;
}

/** Takes the card out of the market into a hand and deals a new one into its place. */
export function takeFromMarket(
  state: GameState,
  marketIndex: number,
  playerIndex: number
): string {
  const cardId = state.market[marketIndex];
  if (!cardId) throw new Error('No card in that market slot');
  state.players[playerIndex].hand.push(cardId);
  state.market[marketIndex] = drawCompany(state);
  return cardId;
}

/** Every other player holding the skill collects the amount. */
export function payOthers(
  state: GameState,
  playerIndex: number,
  skill: SkillId,
  amount: number,
  when: (owner: Player, holding: Holding) => boolean = () => true
): void {
  for (const [index, other] of state.players.entries()) {
    if (index === playerIndex) continue;
    const holding = skillHolder(other, skill);
    if (holding && when(other, holding)) other.cash += amount;
  }
}

/** Removes every order the company has placed and the order placed with it. */
export function dropOrders(state: GameState, cardId: string): void {
  for (const player of state.players)
    for (const holding of player.holdings) {
      if (holding.cardId === cardId) holding.orders = {};
      for (const [need, order] of Object.entries(holding.orders))
        if (order.cardId === cardId)
          delete holding.orders[need as keyof Holding['orders']];
    }
}

/**
 * Repays the debt markers of a company that is leaving out of what it fetched, and
 * hands over the rest. The player's cash can end up negative.
 */
export function cashOut(player: Player, holding: Holding, proceeds: number): void {
  player.cash += proceeds - P.DEBT * holding.debt;
  holding.debt = 0;
}

/** Outside the settlement nobody runs a negative balance: the shortfall is owed until then. */
export function oweShortfall(player: Player): void {
  if (player.cash >= 0) return;
  player.owed -= player.cash;
  player.cash = 0;
}

/** Takes the company off the player's table; its orders both ways are returned. */
export function detach(
  state: GameState,
  playerIndex: number,
  cardId: string
): Holding {
  const player = state.players[playerIndex];
  const holding = holdingOf(player, cardId);
  dropOrders(state, cardId);
  player.holdings = player.holdings.filter(held => held !== holding);
  return holding;
}

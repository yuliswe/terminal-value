import { companyOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { chooseFounder, createGame, founderPrice } from '#src/v3/setup';
import type { GameState } from '#src/v3/state';

function newGame(playerCount: number, seed = 1): GameState {
  const players = Array.from({ length: playerCount }, (_, index) => ({
    id: `p${index}`,
    name: `玩家${index + 1}`,
    isBot: false,
  }));
  return createGame({ players, seed });
}

function buyFounders(state: GameState): void {
  while (state.pending[0]?.kind === 'founder') {
    const [decision] = state.pending;
    if (decision.kind !== 'founder') break;
    const { options, playerIndex } = decision;
    const { cash } = state.players[playerIndex];
    const affordable = options.filter(id => founderPrice(state, id) <= cash);
    chooseFounder(state, affordable[0] ?? options[0]);
  }
}

describe('setting up a game', () => {
  it.each([2, 3, 4])('lays out the table for %i players', playerCount => {
    const state = newGame(playerCount);
    expect(state.market).toHaveLength(playerCount + 2);
    expect(state.driverMarket).toHaveLength(3);
    expect(state.flagshipMarket).toHaveLength(3);
    expect(state.flagshipDeck).toHaveLength(3);
    expect(state.milestoneRow).toHaveLength(3);
    expect(state.macroDeck).toHaveLength(29);
    for (const player of state.players) {
      expect(player.hand).toHaveLength(P.HAND0);
      expect(player.tiles).toHaveLength(3);
      expect(new Set(player.tiles).size).toBe(3);
    }
    expect(state.phase).toBe('founding');
  });

  it('gives the third and fourth seats 2 more cash in a four player game', () => {
    expect(newGame(4).players.map(player => player.cash)).toEqual([90, 90, 92, 92]);
    expect(newGame(3).players.map(player => player.cash)).toEqual([90, 90, 90]);
  });

  it('has every player buy one of two founder companies before the first action', () => {
    const state = newGame(4, 7);
    const pricesPaid: number[] = [];
    while (state.pending[0]?.kind === 'founder') {
      const [decision] = state.pending;
    if (decision.kind !== 'founder') break;
    const { options, playerIndex } = decision;
      expect(options).toHaveLength(2);
      const before = state.players[playerIndex].cash;
      const multiplesBefore = { ...state.multiples };
      const affordable = options.filter(id => founderPrice(state, id) <= before);
      chooseFounder(state, affordable[0] ?? options[0]);
      pricesPaid.push(before - state.players[playerIndex].cash);
      expect(state.multiples).toEqual(multiplesBefore);
    }
    expect(state.phase).toBe('playing');
    expect(state.companyDiscard).toHaveLength(4);
    for (const [index, player] of state.players.entries()) {
      expect(player.holdings).toHaveLength(1);
      const [founder] = player.holdings;
      expect(founder.isNew).toBe(true);
      expect(founder.pricePaid).toBe(pricesPaid[index]);
    }
  });

  it('refuses a founder the player cannot pay for when the other one is affordable', () => {
    const state = newGame(2, 3);
    const [decision] = state.pending;
    if (decision.kind !== 'founder') throw new Error('expected a founder decision');
    const [first, second] = decision.options;
    state.players[0].cash = Math.min(founderPrice(state, first), founderPrice(state, second));
    const dear = founderPrice(state, first) > founderPrice(state, second) ? first : second;
    if (founderPrice(state, first) !== founderPrice(state, second))
      expect(() => chooseFounder(state, dear)).toThrow('afford');
  });

  it('deals every company card to exactly one place', () => {
    const state = newGame(4, 11);
    buyFounders(state);
    const seen = [
      ...state.companyDeck,
      ...state.companyDiscard,
      ...state.market.filter((id): id is string => id !== null),
      ...state.players.flatMap(player => player.holdings.map(holding => holding.cardId)),
    ];
    expect(seen).toHaveLength(72);
    expect(new Set(seen).size).toBe(72);
    expect(seen.every(id => companyOf(id).kind === 'company')).toBe(true);
  });
});

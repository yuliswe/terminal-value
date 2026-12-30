import type { Action } from '#src/v3/game';
import { legalOptions, surveyMoves } from '#src/v3/options';
import { refusalText } from '#src/v3/refusalText';
import type { GameState } from '#src/v3/state';
import {
  dealDriver,
  play,
  scenario,
  settle,
  showDriver,
  showFlagship,
  showInMarket,
  step,
} from '#tests/v3/scenario';

const take = (marketIndex: number): Action => ({
  kind: 'researchMarket',
  section: 'drivers',
  marketIndex,
});
const bid = (amount: number | null): Action => ({ kind: 'bid', amount });

/** Three driver cards lie in the market of a game of three. */
function laidOut(): { state: GameState; cards: string[] } {
  const state = scenario(3);
  const cards = (['margin', 'wc', 'dd'] as const).map((type, at) => showDriver(state, at, type));
  return { state, cards };
}

describe('research in the driver section', () => {
  it('takes the card, draws one more and fills the place from the driver deck', () => {
    const { state, cards } = laidOut();
    const deck = state.driverDeck.length;
    const asked = step(state, take(0));
    expect(asked.pending[0]).toMatchObject({ kind: 'bid', playerIndex: 1, section: 'drivers' });
    const taken = play(asked, bid(null), bid(null));
    expect(taken.players[0].hand).toHaveLength(2);
    expect(taken.players[0].hand).toContain(cards[0]);
    expect(taken.driverDeck).toHaveLength(deck - 2);
    expect(taken.driverMarket.slice(1)).toEqual(cards.slice(1));
    expect(taken.driverMarket[0] === null || taken.driverMarket[0] === cards[0]).toBe(false);
    expect(taken.log.at(-1)?.text).toBe('从公开市场拿走「提升利润率」');
    expect(taken.turn).toMatchObject({ slot: 'research', closed: true });
  });

  it('goes to the highest bidder when the researcher lets go, and stays on a match', () => {
    const { state, cards } = laidOut();
    const asked = play(state, take(0), bid(10));
    expect(() => step(asked, bid(14))).toThrow('at least 5');
    const answered = step(asked, bid(15));
    expect(answered.pending[0]).toMatchObject({ kind: 'answerBid', section: 'drivers', amount: 15 });
    const gone = step(answered, { kind: 'answerBid', match: false });
    expect(gone.players.map(player => player.cash)).toEqual([115, 100, 85]);
    expect(gone.players[2].hand).toEqual([cards[0]]);
    expect(gone.players[0].hand).toHaveLength(1);
    const kept = step(answered, { kind: 'answerBid', match: true });
    expect(kept.players[0].cash).toBe(85);
    expect(kept.players[0].hand).toContain(cards[0]);
  });

  it('can bring a report everybody has seen, which its owner may still lie with', () => {
    const { state } = laidOut();
    state.driverMarket[1] = 'd-short-T';
    state.driverDeck = state.driverDeck.filter(id => id !== 'd-short-T');
    const taken = play(state, take(1), bid(null), bid(null));
    expect(taken.players[0].hand).toContain('d-short-T');
  });

  it('is never open for a flagship, and says why', () => {
    const state = scenario(2);
    showFlagship(state, 0, '天穹云');
    const wanted: Action = { kind: 'researchMarket', section: 'flagships', marketIndex: 0 };
    expect(() => step(state, wanted)).toThrow('cannot be researched');
    const { refused } = surveyMoves(state);
    const mine = refused.find(
      ({ action }) => action.kind === 'researchMarket' && action.section === 'flagships'
    );
    expect(refusalText(mine?.error ?? '')).toBe('龙头不能用调研拿，只能在收购时当场买');
  });

  it('is final beforehand, since others are asked', () => {
    const { state } = laidOut();
    const options = legalOptions(state).filter(
      ({ action }) => action.kind === 'researchMarket' && action.section === 'drivers'
    );
    expect(options.map(({ action }) => action.final)).toEqual(['others', 'others', 'others']);
  });
});

describe('the market at year end', () => {
  it('drops the leftmost driver card, moves the others up and fills the end', () => {
    const { state, cards } = laidOut();
    state.year = 2;
    const next = settle(state);
    expect(next.driverMarket.slice(0, 2)).toEqual(cards.slice(1));
    expect(next.driverMarket[2] === null).toBe(false);
    expect(next.driverDiscard).toEqual([cards[0]]);
  });

  it('shuffles the driver discards back in when the deck is empty, and leaves a gap without any', () => {
    const { state, cards } = laidOut();
    const spare = dealDriver(state, 0, 'rnd');
    state.players[0].hand = [];
    state.settledReports.push(...state.driverDeck);
    state.driverDeck = [];
    state.driverDiscard = [spare];
    const next = settle(state);
    // The one just dropped is in the shuffle too, and one of the two comes back.
    expect([...next.driverMarket, ...next.driverDeck].sort()).toEqual([...cards, spare].sort());
  });

  it('drops companies from the left as before, without moving a multiple', () => {
    const state = scenario(3, 0);
    state.macroDeck = ['calm'];
    state.macro = 'steady';
    const names = ['磐石软件', '黑石煤业', '金沙矿业', '江南银行', '精工轴承'];
    const cards = names.map((name, at) => showInMarket(state, at, name));
    const next = settle(state);
    expect(next.market.slice(0, 3)).toEqual(cards.slice(2));
    expect(next.multiples).toEqual(state.multiples);
  });
});

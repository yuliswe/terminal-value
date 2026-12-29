import { applyAction } from '#src/v3/game';
import { toView } from '#src/v3/view';
import {
  dealCompany,
  dealDriver,
  give,
  id,
  play,
  scenario,
  showInMarket,
  step,
} from '#tests/v3/scenario';

describe('taking a turn back', () => {
  it('undoes what the player has done since the turn began', () => {
    const start = scenario();
    give(start, 1, '磐石软件');
    const begun = play(start, { kind: 'pass', slot: 'exit' }, { kind: 'endTurn' });
    expect(begun.turn?.playerIndex).toBe(1);
    expect(begun.canUndo).toBe(false);
    const sold = step(begun, { kind: 'sell', cardId: id('磐石软件') });
    expect(sold.canUndo).toBe(true);
    const back = applyAction(sold, 1, { kind: 'undo' });
    expect(back.players[1].holdings).toHaveLength(1);
    expect(back.players[1].cash).toBe(100);
    expect(back.multiples.T).toBe(9);
    expect(back.turn?.slot).toBeNull();
    expect(back.canUndo).toBe(false);
    expect(() => applyAction(back, 1, { kind: 'undo' })).toThrow('Nothing');
  });

  it('cannot take back a draw, only what came after it', () => {
    const start = scenario();
    give(start, 1, '磐石软件');
    const cardId = dealDriver(start, 1, 'dd');
    const turn = play(start, { kind: 'pass', slot: 'exit' }, { kind: 'endTurn' });
    const drawn = step(turn, { kind: 'playDriver', cardId });
    expect(drawn.players[1].hand).toHaveLength(2);
    expect(drawn.canUndo).toBe(false);
    const more = step(drawn, { kind: 'buyEfficiency', cardId: id('磐石软件') });
    const back = applyAction(more, 1, { kind: 'undo' });
    expect(back.players[1].hand).toHaveLength(2);
    expect(back.players[1].cash).toBe(100);
  });

  it('is only for the player whose turn it is', () => {
    const start = play(scenario(), { kind: 'pass', slot: 'exit' });
    expect(() => applyAction(start, 1, { kind: 'undo' })).toThrow('Not your turn');
  });
});

describe('what each player sees', () => {
  it('hides other hands, the decks and cards being chosen among', () => {
    const start = scenario(3);
    dealCompany(start, 1, '磐石软件');
    showInMarket(start, 0, '黑石煤业');
    const state = step(start, { kind: 'researchDeck' });
    const own = toView(state, 0);
    const other = toView(state, 1);
    expect(own.pending[0]).toMatchObject({ kind: 'keep' });
    expect(other.pending[0]).toMatchObject({ kind: 'keep', options: [] });
    expect(other.players[1].hand).toHaveLength(1);
    expect(own.players[1]).toMatchObject({ hand: [], handCount: 1 });
    expect(own).not.toHaveProperty('driverDeck');
    expect(own).not.toHaveProperty('rng');
    expect(own).not.toHaveProperty('checkpoint');
    expect(own.driverDeckCount).toBe(state.driverDeck.length);
    expect(own.options.length).toBeGreaterThan(0);
    expect(other.options).toEqual([]);
    expect(toView(state, null).you).toBeNull();
    expect(own.scores).toHaveLength(3);
  });
});

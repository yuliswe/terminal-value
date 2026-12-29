import { DRIVER_CARDS } from '#src/v3/cards';
import { applyAction } from '#src/v3/game';
import type { GameState } from '#src/v3/state';
import { toView } from '#src/v3/view';
import { playRandomly } from '#tests/v3/playRandomly';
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
    // Too little to make an offer with, so the sale goes straight to the bank.
    start.players[0].cash = 10;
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
    const margin = dealDriver(start, 1, 'margin');
    const turn = play(start, { kind: 'pass', slot: 'exit' }, { kind: 'endTurn' });
    const drawn = step(turn, { kind: 'playDriver', cardId });
    expect(drawn.players[1].hand).toHaveLength(3);
    expect(drawn.canUndo).toBe(false);
    const target = id('磐石软件');
    const more = step(drawn, { kind: 'playDriver', cardId: margin, target });
    const back = applyAction(more, 1, { kind: 'undo' });
    expect(back.players[1].hand).toHaveLength(3);
    expect(back.players[1].cash).toBe(100);
  });

  it('is only for the player whose turn it is', () => {
    const start = play(scenario(), { kind: 'pass', slot: 'exit' });
    expect(() => applyAction(start, 1, { kind: 'undo' })).toThrow('Not your turn');
  });
});

describe('going back one step at a time', () => {
  const MARGIN = DRIVER_CARDS.find(({ type }) => type === 'margin')!.id;
  /** Player 1 at the start of a turn, with companies and somebody to order from. */
  function begun() {
    const start = scenario(2, 100);
    for (const name of ['磐石软件', '精工轴承', '天枢精机']) give(start, 1, name);
    give(start, 0, '黑石煤业');
    dealDriver(start, 1, 'dd');
    start.driverDeck = start.driverDeck.filter(card => card !== MARGIN);
    start.players[1].hand.push(MARGIN);
    return play(start, { kind: 'pass', slot: 'exit' }, { kind: 'endTurn' });
  }
  /** An efficiency marker on the company, with 提升利润率. */
  const eff = (name: string) => ({
    kind: 'playDriver' as const,
    cardId: MARGIN,
    target: id(name),
  });
  const order = {
    kind: 'order',
    cardId: id('天枢精机'),
    need: 'energy',
    supplier: 0,
    supplierCardId: id('黑石煤业'),
  } as const;
  const undo = { kind: 'undo' as const };
  const restart = { kind: 'restart' as const };
  const table = (state: GameState) =>
    JSON.stringify([state.players, state.multiples, state.turn, state.log]);

  it('takes back several moves in a row, each to exactly what it was', () => {
    const states = [begun()];
    for (const action of [order, eff('磐石软件')])
      states.push(step(states.at(-1)!, action));
    expect(states.map(state => state.steps.length)).toEqual([0, 1, 2]);
    const one = applyAction(states[2], 1, undo);
    expect(table(one)).toBe(table(states[1]));
    expect([one.canUndo, one.canRestart]).toEqual([true, true]);
    const none = applyAction(one, 1, undo);
    expect(table(none)).toBe(table(states[0]));
    expect([none.canUndo, none.canRestart]).toEqual([false, false]);
    expect(() => applyAction(none, 1, undo)).toThrow('Nothing');
  });

  it('starts the turn over in one go, and remembers moves again after that', () => {
    const start = begun();
    const once = applyAction(play(start, order, eff('磐石软件')), 1, restart);
    expect(table(once)).toBe(table(start));
    expect([once.canUndo, once.canRestart, once.steps.length]).toEqual([false, false, 0]);
    expect(() => applyAction(once, 1, restart)).toThrow('Nothing');
    expect(step(once, eff('精工轴承')).steps).toHaveLength(1);
  });

  it('goes back no further than a move that is final', () => {
    const start = begun();
    const [card] = start.players[1].hand;
    const drawn = play(start, eff('磐石软件'), { kind: 'playDriver', cardId: card });
    expect([drawn.canUndo, drawn.canRestart, drawn.steps.length]).toEqual([false, false, 0]);
    expect(() => applyAction(drawn, 1, undo)).toThrow('Nothing');
    const more = step(drawn, order);
    const back = applyAction(more, 1, restart);
    expect(back.players[1].hand).toHaveLength(2);
    expect(back.players[1].holdings[0].efficiency).toBe(1);
  });

  it('is only for the player whose turn it is', () => {
    const one = play(begun(), eff('磐石软件'));
    expect(() => applyAction(one, 0, restart)).toThrow('Not your turn');
    expect(toView(one, 1)).toMatchObject({ canUndo: true, canRestart: true });
    expect(toView(one, 0)).toMatchObject({ canUndo: false, canRestart: false });
  });

  it('works in whole random games: snapshots never nest, and every step leads back', () => {
    let tried = 0;
    let previous: GameState | null = null;
    playRandomly(3, 9, state => {
      for (const saved of [...state.steps, state.checkpoint ?? '{"steps":[],"checkpoint":null}']) {
        const { steps, checkpoint } = JSON.parse(saved) as GameState;
        if (steps.length > 0 || checkpoint !== null) throw new Error('a snapshot holds another');
      }
      if (state.canUndo && previous) {
        const seat = state.turn!.playerIndex;
        const back = applyAction(state, seat, undo);
        if (table(back) !== table(previous)) throw new Error('undo went somewhere else');
        if (back.log.length >= state.log.length) throw new Error('a move left no line in the log');
        expect(JSON.parse(JSON.stringify(back))).toEqual(back);
        tried += 1;
      }
      previous = structuredClone(state);
    });
    expect(tried).toBeGreaterThan(20);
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
    expect(own).not.toHaveProperty('steps');
    expect(own.driverDeckCount).toBe(state.driverDeck.length);
    expect(own.options.length).toBeGreaterThan(0);
    expect(other.options).toEqual([]);
    expect(toView(state, null).you).toBeNull();
    expect(own.scores).toHaveLength(3);
  });
});

import type { GameState } from '#src/v3/state';
import { toView } from '#src/v3/view';
import { scenario, settle, step } from '#tests/v3/scenario';

/** Nobody but the owner may learn which tiles somebody was dealt and has not fixed. */
describe('open philosophy tiles', () => {
  const dealt = (): GameState => {
    const state = scenario(2, 0);
    state.players[0].tiles = ['ops', 'pace', 'fin'];
    state.players[1].tiles = ['pick', 'val', 'port'];
    return state;
  };
  const tiles = (state: GameState, viewer: number | null, whose: number) =>
    toView(state, viewer).players[whose].tiles;

  it('are shown to their owner only', () => {
    const state = dealt();
    expect(tiles(state, 0, 0)).toEqual(['ops', 'pace', 'fin']);
    expect(tiles(state, 1, 0)).toEqual([]);
    expect(tiles(state, null, 0)).toEqual([]);
    expect(tiles(state, null, 1)).toEqual([]);
  });

  it('become public one by one as they are fixed', () => {
    const state = dealt();
    state.players[0].sides = ['PAS'];
    expect(tiles(state, 1, 0)).toEqual(['ops']);
    expect(tiles(state, null, 0)).toEqual(['ops']);
    state.players[0].sides = ['PAS', 'L', 'LONG'];
    expect(tiles(state, 1, 0)).toEqual(['ops', 'pace', 'fin']);
  });

  it('do not show through anything else sent while their owner is choosing', () => {
    const asked = settle(dealt(), 1);
    expect(asked.pending[0]).toMatchObject({ kind: 'tile', playerIndex: 0 });
    const after = step(asked, { kind: 'tile', tile: 'ops', side: 'PAS' });
    for (const viewer of [1, null]) {
      expect(toView(asked, viewer).options).toEqual([]);
      const sent = JSON.stringify([toView(asked, viewer), toView(after, viewer)]);
      expect(['"pace"', '"fin"'].filter(id => sent.includes(id))).toEqual([]);
    }
    expect(JSON.stringify(toView(asked, 0)).includes('"pace"')).toBe(true);
  });
});

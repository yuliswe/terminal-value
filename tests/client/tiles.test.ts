import { faceOf, fixedSideOf, tileOf } from '#src/client/v3/cards/tileAbout';
import { completed, selectable } from '#src/client/v3/select/matching';
import { playsOf } from '#src/client/v3/select/plays';
import { finalWarnings, playText } from '#src/client/v3/select/playText';
import { TILES } from '#src/v3/data/tiles';
import { toView } from '#src/v3/view';
import { scenario, settle } from '#tests/v3/scenario';

describe('the two faces of a philosophy tile', () => {
  it('are dark for the first side and parchment for the second', () => {
    const fronts = TILES.flatMap(({ sides }) => sides.map(({ id }) => id)).filter(
      id => faceOf(id).look === 'front'
    );
    expect(fronts).toEqual(['L', 'G', 'N', 'FOC', 'LONG', 'CON', 'ACT', 'DVD']);
    expect(faceOf('PAS').other.id).toBe('ACT');
  });

  it('are both open until one of them is fixed', () => {
    expect(fixedSideOf(tileOf('ops'), ['L'])).toBe(undefined);
    expect(fixedSideOf(tileOf('ops'), ['L', 'PAS'])).toBe('PAS');
  });
});

describe('fixing a tile', () => {
  it('is a choice of one card among the sides of the open tiles', () => {
    const start = scenario(2, 0);
    start.players[0].tiles = ['ops', 'pace', 'fin'];
    start.players[0].sides = ['PAS'];
    const view = toView(settle(start, 3), 0);
    const plays = playsOf(view, action => action.kind === 'tile');
    expect(selectable(plays, [])).toEqual(new Set(['LONG', 'SHORT', 'L', 'E']));
    expect(selectable(plays, ['LONG']).size).toBe(0);
    const ready = completed(plays, ['LONG']);
    expect(ready.map(play => playText({ game: view, me: 0 }, play))).toEqual(['翻定 长线派']);
    expect(finalWarnings({ game: view, me: 0 }, ready)).toHaveLength(1);
  });
});

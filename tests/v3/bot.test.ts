import { chooseAction } from '#src/v3/bot/choose';
import { standing } from '#src/v3/bot/value';
import { legalOptions } from '#src/v3/options';
import type { GameState } from '#src/v3/state';
import { dealDriver, give, id, scenario, step, withSides } from '#tests/v3/scenario';

/** Year 8: 磐石软件 in front of player 2, and player 1 holding 恶意收购 with tech cheap. */
function raidable(cash = 200): GameState {
  const state = scenario(2, cash);
  state.year = 8;
  state.multiples.T = 7;
  give(state, 1, '磐石软件');
  dealDriver(state, 0, 'raid');
  return state;
}

function answerTo(offer: number): unknown {
  const early = raidable();
  early.year = 2;
  return chooseAction(
    step(early, { kind: 'hostile', owner: 1, cardId: id('磐石软件'), offer })
  );
}

describe('computer players and 恶意收购', () => {
  it('refuse an offer worth less than the company under its pill, and take a rich one', () => {
    expect(answerTo(66)).toEqual({ kind: 'takeover', accept: false });
    expect(answerTo(150)).toEqual({ kind: 'takeover', accept: true });
  });

  it('offer enough to make refusing the worse choice for the owner', () => {
    const state = raidable();
    state.multiples.T = 3;
    // At the minimum of 42 the owner would rather keep it under one marker.
    const action = chooseAction(state);
    // Late in the game the cash counts for little, so it takes the highest offer.
    expect(action).toMatchObject({ kind: 'hostile', offer: 66 });
    expect(chooseAction(step(state, action))).toEqual({ kind: 'takeover', accept: true });
  });

  it('swap the card away as 顺势派, who can never play it', () => {
    const state = raidable();
    withSides(state, 0, 'MOM');
    expect(chooseAction(state)).toEqual({ kind: 'discardRaid' });
  });

  it('otherwise keep it while no industry is below its baseline', () => {
    const state = raidable();
    state.multiples.T = 9;
    const acted = step(state, { kind: 'pass', slot: 'exit' });
    expect(chooseAction(acted)).toEqual({ kind: 'endTurn' });
  });
});

describe('computer players and 管理层更换', () => {
  /** Only 谷雨食品, its supplier, and two companies the skill may be used on. */
  function managed(year: number): GameState {
    const state = scenario(2);
    state.year = year;
    for (const name of ['谷雨食品', '金沙矿业', '远航重工', '黑石煤业'])
      give(state, 0, name);
    return state;
  }
  const uses = (state: GameState) =>
    legalOptions(state).filter(({ action }) => action.kind === 'useSkill');

  it('value the marker and the risk on the target against the 14 it costs', () => {
    const state = managed(5);
    const gain = (name: string): number => {
      const use = uses(state).find(
        ({ action }) => action.kind === 'useSkill' && action.target === id(name)
      );
      return use ? standing(use.next, 0) - standing(state, 0) : 0;
    };
    // A mature company keeps its terminal value; a declining one scores its liquidation.
    expect(gain('远航重工')).toBeGreaterThan(14);
    expect(gain('远航重工')).toBeGreaterThan(gain('黑石煤业'));
  });

  it('use it on the company that gains most when they can do nothing better', () => {
    const state = managed(5);
    state.players[0].usedSlots = ['research', 'acquire', 'finance', 'exit'];
    expect(chooseAction(state)).toEqual({
      kind: 'useSkill',
      cardId: id('谷雨食品'),
      target: id('远航重工'),
    });
  });
});

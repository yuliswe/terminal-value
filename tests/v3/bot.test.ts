import { chooseAction } from '#src/v3/bot/choose';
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
    expect(action).toMatchObject({ kind: 'hostile', offer: 54 });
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

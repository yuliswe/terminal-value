import { chooseAction } from '#src/v3/bot/choose';
import { applyAction, awaitedPlayer, finalScores } from '#src/v3/game';
import { createGame } from '#src/v3/setup';
import { checkInvariants } from '#tests/v3/invariants';
import { playRandomly } from '#tests/v3/playRandomly';

describe('random play', () => {
  it.each([2, 3, 4])('finishes a legal game with %i players', playerCount => {
    for (let seed = 1; seed <= 3; seed++) {
      const { state } = playRandomly(playerCount, seed * 101 + playerCount);
      expect(state.phase).toBe('finished');
      const scores = finalScores(state);
      expect(scores).toHaveLength(playerCount);
      expect(state.year).toBeLessThanOrEqual(10);
    }
  });
});

describe('computer players', () => {
  it('play a two player game to the end without breaking a rule', () => {
    const players = ['甲', '乙'].map(name => ({ id: name, name, isBot: true }));
    let state = createGame({ players, seed: 11 });
    for (let steps = 0; state.phase !== 'finished'; steps++) {
      if (steps > 3000) throw new Error('The game does not end');
      const index = awaitedPlayer(state);
      if (index === null) break;
      state = applyAction(state, index, chooseAction(state));
      checkInvariants(state);
    }
    const [winner, loser] = finalScores(state);
    expect(winner.total).toBeGreaterThan(300);
    expect(loser.total).toBeGreaterThan(100);
  });
});

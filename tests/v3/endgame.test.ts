import { finalScores } from '#src/v3/game';
import { P } from '#src/v3/data/params';
import { scoreOf } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import { give, scenario, settle, showFlagship, withSides } from '#tests/v3/scenario';

/** Runs a test with another score line; the parameters are plain data. */
function withLine(line: number, run: () => void): void {
  const lines = P.END_SCORE as unknown as number[];
  const before = [...lines];
  lines.fill(line);
  try {
    run();
  } finally {
    before.forEach((value, at) => (lines[at] = value));
  }
}

const said = (state: GameState): string[] => state.log.map(entry => entry.text);

describe('the value of the portfolio', () => {
  it('leaves out cash, what is owed and milestones', () => {
    const state = scenario(2, 500);
    give(state, 0, '磐石软件', { debt: 1 });
    const { total } = scoreOf(state, 0);
    // 7 × 9 less one debt marker.
    expect(total).toBe(63 - 20);
    state.players[0].cash = 0;
    state.players[0].owed = 30;
    state.players[0].milestones = ['chain', 'exits', 'lean'];
    expect(scoreOf(state, 0).total).toBe(total);
    state.players[0].reorgs = 1;
    expect(scoreOf(state, 0).total).toBe(total - 30);
  });

  it('scores a company bought in the last year like any other', () => {
    const state = scenario(2);
    give(state, 0, '磐石软件', { isNew: true, age: 0, pricePaid: 20 });
    expect(scoreOf(state, 0).companies[0].value).toBe(63);
  });

  it('gives 长线派 15 for a company held through four settlements', () => {
    const state = scenario(2);
    give(state, 0, '磐石软件', { age: 4 });
    give(state, 0, '泰和保险', { age: 3 });
    const before = scoreOf(state, 0).total;
    withSides(state, 0, 'LONG');
    expect(scoreOf(state, 0).total).toBe(before + 15);
  });

  it('decides a draw by cash, and only a draw', () => {
    const state = scenario(3, 10);
    give(state, 0, '磐石软件');
    give(state, 1, '金石信托', { riskMod: 1 });
    state.players[1].cash = 11;
    state.players[2].cash = 900;
    const order = finalScores(state).map(line => line.playerIndex);
    expect(order).toEqual([1, 0, 2]);
  });
});

describe('the end of the game', () => {
  it('comes after the tenth settlement whatever the scores', () => {
    const over = settle(scenario(2), 10);
    expect(over.phase).toBe('finished');
    expect(over.year).toBe(10);
    expect(said(over)).toContain('第 10 年结束，开始算分');
  });

  it('comes at a year end once somebody has reached the score line, before the next macro card', () => {
    withLine(63, () => {
      const start = scenario(2);
      give(start, 1, '磐石软件');
      const macros = start.macroDeck.length;
      const over = settle(start, 4);
      expect(over.phase).toBe('finished');
      expect(over.year).toBe(4);
      expect(over.turn).toBeNull();
      expect(over.macroDeck).toHaveLength(macros);
      expect(said(over).at(-1)).toBe('玩家2的资产组合价值达到 63，游戏结束');
    });
  });

  it('does not come while everybody is below the line, nor in the middle of a year', () => {
    withLine(64, () => {
      const start = scenario(2);
      give(start, 1, '磐石软件');
      expect(settle(start, 4)).toMatchObject({ phase: 'playing', year: 5 });
    });
    withLine(63, () => {
      const start = scenario(2);
      give(start, 1, '磐石软件');
      expect(start.phase).toBe('playing');
    });
  });

  it('reads the multiples after they have gone back towards their baselines', () => {
    // 市场定价派: 7 × 11 at the end of the year, 7 × 13 during it.
    const at = (line: number): string => {
      let phase = '';
      withLine(line, () => {
        const start = scenario(2);
        give(start, 0, '磐石软件');
        withSides(start, 0, 'K');
        start.multiples.T = 13;
        phase = settle(start, 4).phase;
      });
      return phase;
    };
    expect([at(77), at(78)]).toEqual(['finished', 'playing']);
  });

  it('leaves the flagships that lie in the market where they are', () => {
    const start = scenario(2);
    const cardId = showFlagship(start, 0, '天穹云');
    expect(settle(start, 10).flagshipMarket).toEqual([cardId, null, null]);
  });
});

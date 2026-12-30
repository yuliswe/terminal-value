import { yearlyIncome } from '#src/v3/income';
import type { IncomeKind } from '#src/v3/income';
import type { GameState } from '#src/v3/state';
import {
  give,
  id,
  scenario,
  setMacro,
  settle,
  withSides,
} from '#tests/v3/scenario';

const amountOf = (state: GameState, playerIndex: number, kind: IncomeKind): number =>
  yearlyIncome(state, playerIndex).parts.find(part => part.kind === kind)?.amount ?? 0;

/** A table where every kind of yearly income is at work for one of the two players. */
function busyTable(): GameState {
  const start = scenario(2, 105);
  give(start, 0, '天枢精机', {
    debt: 1,
    orders: { energy: { supplier: 1, cardId: id('黑石煤业') } },
  });
  give(start, 0, '磐石软件');
  give(start, 1, '黑石煤业', { restructured: true });
  give(start, 1, '泰和保险');
  withSides(start, 0, 'PAS');
  withSides(start, 1, 'DVD');
  return start;
}

describe('yearly income', () => {
  it('adds up to what the settlement really pays, for both players', () => {
    for (const macro of ['calm', 'supply', 'hike', 'boom'] as const) {
      const start = busyTable();
      setMacro(start, macro);
      const expected = [0, 1].map(index => yearlyIncome(start, index).total);
      const before = start.players.map(player => player.cash);
      const after = settle(start).players.map(player => player.cash);
      expect(after.map((cash, index) => cash - before[index])).toEqual(expected);
    }
  });

  it('is the sum of its parts, and every part the sum of its lines', () => {
    const { total, parts } = yearlyIncome(busyTable(), 0);
    expect(parts.reduce((sum, part) => sum + part.amount, 0)).toBe(total);
    for (const part of parts)
      expect(part.lines.reduce((sum, line) => sum + line.amount, 0)).toBe(
        part.amount
      );
  });

  it('names each cause on its own', () => {
    const state = busyTable();
    // 天枢精机 8 and 磐石软件 7.
    expect(amountOf(state, 0, 'cashFlow')).toBe(15);
    expect(amountOf(state, 0, 'orders')).toBe(-4);
    expect(amountOf(state, 1, 'supply')).toBe(4);
    // 被动派 without an operate action; 分红派 every year; 浮存金 is a skill like any other.
    expect(amountOf(state, 0, 'tile')).toBe(10);
    expect(amountOf(state, 1, 'tile')).toBe(4);
    expect(amountOf(state, 1, 'skill')).toBe(3);
    // One marker on a company of risk 2: 1 + 2.
    expect(amountOf(state, 0, 'interest')).toBe(-3);
    // Two resource companies or fewer on the table.
    expect(amountOf(state, 1, 'trait') > 0).toBe(true);
  });

  it('leaves out the lines that are nothing, and keeps the debt marker count findable', () => {
    const state = busyTable();
    const interest = yearlyIncome(state, 0).parts.find(part => part.kind === 'interest');
    expect(interest?.lines.map(line => line.cardId)).toEqual([id('天枢精机')]);
    const macro = yearlyIncome(state, 0).parts.find(part => part.kind === 'macro');
    expect(macro).toEqual({ kind: 'macro', amount: 0, lines: [] });
  });

  it('shows what a philosophy takes off the interest as a line of the player alone', () => {
    const state = busyTable();
    const gross = amountOf(state, 0, 'interest');
    withSides(state, 0, 'L');
    const interest = yearlyIncome(state, 0).parts.find(part => part.kind === 'interest');
    expect(interest?.amount).toBe(Math.min(0, gross + 2));
    expect(interest?.lines.at(-1)).toEqual({ cardId: null, amount: 2 });
  });
});

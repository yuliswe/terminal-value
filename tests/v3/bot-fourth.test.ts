import { cashRate, cashWorth } from '#src/v3/bot/cash';
import { chooseAction } from '#src/v3/bot/choose';
import { P } from '#src/v3/data/params';
import type { GameState } from '#src/v3/state';
import {
  dealDriver,
  give,
  id,
  scenario,
  showDriver,
  showFlagship,
  step,
} from '#tests/v3/scenario';

/** Year `year`, with these actions of player 1 already used. */
function late(year: number, used: GameState['players'][0]['usedSlots'], cash = 200): GameState {
  const state = scenario(2, cash);
  state.year = year;
  state.players[0].usedSlots = used;
  return state;
}

describe('what cash is worth to a computer player', () => {
  it('is its face value early, less every year later, and nothing after the last action', () => {
    const rates = [1, 4, 6, 8, 10].map(year => cashRate(late(year, []), 0));
    expect(rates[0]).toBe(1);
    rates.slice(1).forEach((rate, at) => expect(rates[at]).toBeGreaterThan(rate));
    const over = late(P.YEARS, ['research', 'operate', 'exit']);
    over.turn!.playerIndex = 1;
    expect(cashWorth(over, 0, 500)).toBe(0);
  });

  it('falls short of itself in a pile too big to be spent', () => {
    const state = late(9, []);
    const first = cashWorth(state, 0, 100);
    expect(first * 5).toBeGreaterThan(cashWorth(state, 0, 500));
  });
});

describe('computer players in the last year', () => {
  it('repay debt with the last action rather than keep the cash', () => {
    const state = late(P.YEARS, ['research', 'acquire'], 60);
    give(state, 0, '磐石软件', { debt: 1 });
    expect(chooseAction(state)).toEqual({ kind: 'repay', cardId: id('磐石软件') });
  });

  it('buy a dilution marker back, and then another', () => {
    const state = late(P.YEARS, ['research', 'acquire']);
    give(state, 0, '磐石软件', { diluted: true });
    give(state, 0, '江南银行', { diluted: true });
    const first = chooseAction(state);
    expect(first).toMatchObject({ kind: 'buyback', cardId: id('江南银行') });
    expect(chooseAction(step(state, first))).toMatchObject({
      kind: 'buyback',
      cardId: id('磐石软件'),
    });
  });
});

describe('computer players and the new market', () => {
  it('buy a flagship that lifts the companies they have', () => {
    const state = scenario(2, 200);
    state.year = 5;
    state.players[1].cash = 0;
    for (const name of ['磐石软件', '北辰游戏', '巨石搜索']) give(state, 0, name);
    showFlagship(state, 0, '天穹云');
    showFlagship(state, 1, '济世医药');
    expect(chooseAction(state)).toEqual({
      kind: 'buyDirect',
      section: 'flagships',
      marketIndex: 0,
    });
  });

  it('take a driver card they have a use for', () => {
    const state = scenario(2, 60);
    state.year = 5;
    state.players[0].usedSlots = ['acquire'];
    give(state, 0, '江南银行');
    showDriver(state, 1, 'margin');
    expect(chooseAction(state)).toEqual({
      kind: 'researchMarket',
      section: 'drivers',
      marketIndex: 1,
    });
  });

  it('raise on a flagship they want by enough for the buyer to let go', () => {
    const state = scenario(2, 400);
    state.year = 5;
    showFlagship(state, 0, '天穹云');
    for (const name of ['磐石软件', '北辰游戏', '巨石搜索']) give(state, 1, name);
    const asked = step(state, { kind: 'buyDirect', section: 'flagships', marketIndex: 0 });
    const raise = chooseAction(asked);
    if (raise.kind !== 'raise' || raise.amount === null) throw new Error('expected a raise');
    expect(chooseAction(step(asked, raise))).toEqual({ kind: 'answerRaise', match: false });
  });

  it('play past two driver cards when 组合经营 lets them', () => {
    let state = scenario(2, 100);
    state.year = P.YEARS;
    state.players[0].usedSlots = ['acquire', 'research'];
    state.players[0].milestones = ['lean'];
    give(state, 0, '江南银行');
    for (let card = 0; card < 3; card++) dealDriver(state, 0, 'margin');
    for (let card = 0; card < 3; card++) state = step(state, chooseAction(state));
    expect(state.players[0].holdings[0].efficiency).toBe(3);
  });
});

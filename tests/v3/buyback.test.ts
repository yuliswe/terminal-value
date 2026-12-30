import type { Action } from '#src/v3/game';
import { buybackPrice } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import type { Holding } from '#src/v3/types';
import { offeredActions } from '#tests/v3/helpers';
import { dealDriver, give, id, play, scenario, step, withSides } from '#tests/v3/scenario';

const back = (name: string, pillSide?: boolean): Action =>
  pillSide === undefined
    ? { kind: 'buyback', cardId: id(name) }
    : { kind: 'buyback', cardId: id(name), pillSide };

/** 磐石软件 with a dilution marker: sale base 6, tech on ×9. */
function diluted(changes: Partial<Holding> = { diluted: true }, cash = 200): GameState {
  const state = scenario(2, cash);
  give(state, 0, '磐石软件', changes);
  return state;
}

describe('the price of a buyback', () => {
  it('is the sale base read one cell below the multiple, and at ×3 on ×3', () => {
    const state = diluted();
    const [seat] = state.players;
    const prices = [3, 5, 7, 9, 11, 13].map(multiple => {
      state.multiples.T = multiple;
      return buybackPrice(state, seat, seat.holdings[0]);
    });
    expect(prices).toEqual([18, 18, 30, 42, 54, 66]);
  });

  it('grows with the company, and counts a sale base of 0 as 1', () => {
    const state = diluted({ diluted: true, efficiency: 2 });
    const [seat] = state.players;
    // Sale base 6 and the 4 the markers add.
    expect(buybackPrice(state, seat, seat.holdings[0])).toBe(70);
    seat.holdings[0].efficiency = 0;
    seat.holdings[0].impairment = 3;
    expect(buybackPrice(state, seat, seat.holdings[0])).toBe(7);
  });

  it('is 12 more for a startup or growth company, by the stage it is in now', () => {
    const state = scenario(2);
    const chip = give(state, 0, '微光芯片', { diluted: true });
    const [seat] = state.players;
    const base = 4;
    expect(buybackPrice(state, seat, chip)).toBe(base * 7 + 12);
  });

  it('is 8 less with 回购计划, down to 4, and never more than without it', () => {
    const state = diluted();
    give(state, 0, '四方包装');
    const [seat] = state.players;
    const [soft] = seat.holdings;
    expect(buybackPrice(state, seat, soft)).toBe(42 - 8);
    soft.impairment = 3;
    // Sale base 0, counted as 1: 7 and 3 without the skill.
    expect(buybackPrice(state, seat, soft)).toBe(4);
    state.multiples.T = 3;
    expect(buybackPrice(state, seat, soft)).toBe(3);
  });
});

describe('buying back', () => {
  it('pays the bank, takes one marker off and is part of the finance action', () => {
    const state = step(diluted(), back('磐石软件'));
    expect(state.players[0].cash).toBe(200 - 42);
    expect(state.players[0].holdings[0].diluted).toBe(false);
    expect(state.turn).toMatchObject({ slot: 'finance', closed: false });
    expect(state.log.at(-1)?.text).toBe('回购磐石软件上的 1 个稀释标记，付 42 现金');
  });

  it('takes either side, by choice when both lie there', () => {
    const both = diluted({ diluted: true, pillMarkers: 2 });
    const [holding] = step(both, back('磐石软件')).players[0].holdings;
    expect(holding).toMatchObject({ diluted: false, pillMarkers: 2 });
    const [other] = step(both, back('磐石软件', true)).players[0].holdings;
    expect(other).toMatchObject({ diluted: true, pillMarkers: 1 });
    const offered = offeredActions(both).filter(action => action.kind === 'buyback');
    expect(offered).toEqual([back('磐石软件', false), back('磐石软件', true)]);
  });

  it('opens the company to hostile takeovers again once its last pill marker is gone', () => {
    const state = diluted({ pillMarkers: 1 });
    state.multiples.T = 7;
    dealDriver(state, 1, 'raid');
    const free = play(state, back('磐石软件'), { kind: 'endTurn' });
    expect(offeredActions(free).some(action => action.kind === 'hostile')).toBe(true);
  });

  it('is done once a company in one action, on as many companies as can be paid for', () => {
    const state = diluted({ diluted: true, pillMarkers: 1 }, 400);
    give(state, 0, '精工轴承', { diluted: true });
    const once = step(state, back('磐石软件'));
    expect(() => step(once, back('磐石软件'))).toThrow('One buyback');
    const twice = step(once, back('精工轴承'));
    expect(twice.players[0].holdings.map(held => held.diluted)).toEqual([false, false]);
  });

  it('goes with debt and repayment, but not with an issue on the same company', () => {
    const state = diluted({ diluted: true, debt: 1 }, 400);
    give(state, 0, '江南银行');
    const all = play(
      state,
      back('磐石软件'),
      { kind: 'repay', cardId: id('磐石软件') },
      { kind: 'issueEquity', cardId: id('江南银行') }
    );
    expect(all.players[0].holdings[0]).toMatchObject({ diluted: false, debt: 0 });
    expect(() => step(all, back('江南银行'))).toThrow('same action');
    const first = step(state, back('磐石软件'));
    expect(() => step(first, { kind: 'issueEquity', cardId: id('磐石软件') })).toThrow(
      'same action'
    );
  });

  it('is refused without a marker, without the cash and to 复利派', () => {
    expect(() => step(diluted({}), back('磐石软件'))).toThrow('No dilution marker');
    expect(() => step(diluted({ diluted: true }, 41), back('磐石软件'))).toThrow('to buy back');
    const state = diluted();
    withSides(state, 0, 'CMP');
    expect(() => step(state, back('磐石软件'))).toThrow('Compounding');
  });
});

import { BASELINE, INDUSTRIES } from '#src/game/constants';
import { MACROS } from '#src/game/data/macros';
import { yearEndCashFlow } from '#src/game/rules';
import type { GameState, Industry, MacroId } from '#src/game/types';
import {
  endYear,
  newGame,
  withHolding,
  withMacro,
  withPlayer,
} from '#tests/helpers';

/** A two-player game with an empty market, so only the macro card moves multiples. */
function quietGame(macro: MacroId): GameState {
  const state = withMacro(newGame(2), macro);
  state.market = [null, null, null, null];
  state.deck = state.deck.filter(cardId => cardId.startsWith('d-'));
  return state;
}

const EXPECTED_MULTIPLES: Record<MacroId, Record<Industry, number>> = {
  hike: { tech: 8, consumer: 7, finance: 7, resources: 7 },
  cut: { tech: 10, consumer: 9, finance: 9, resources: 9 },
  inflation: { ...BASELINE, resources: 9 },
  taxCut: BASELINE,
  recession: { ...BASELINE, resources: 7 },
  boom: { ...BASELINE, resources: 9 },
  bubble: { ...BASELINE, tech: 10 },
  burst: { ...BASELINE, tech: 7 },
  consumerUpgrade: { ...BASELINE, consumer: 9 },
  creditCrunch: { ...BASELINE, finance: 7 },
  panic: BASELINE,
  calm: BASELINE,
  'headwind-tech': { ...BASELINE, tech: 8 },
  'headwind-consumer': { ...BASELINE, consumer: 7 },
  'headwind-finance': { ...BASELINE, finance: 7 },
  'headwind-resources': { ...BASELINE, resources: 7 },
  'tailwind-tech': { ...BASELINE, tech: 10 },
  'tailwind-consumer': { ...BASELINE, consumer: 9 },
  'tailwind-finance': { ...BASELINE, finance: 9 },
  'tailwind-resources': { ...BASELINE, resources: 9 },
};

describe('macro cards and industry multiples', () => {
  it.each(Object.keys(MACROS) as MacroId[])(
    '%s moves the multiples as printed',
    macro => {
      expect(endYear(quietGame(macro)).multiples).toEqual(
        EXPECTED_MULTIPLES[macro]
      );
    }
  );
});

/** Cash one company pays in a year with this macro card. */
function flow(name: string, macro: MacroId, patch = {}): number {
  const state = withHolding(newGame(2), 0, name, patch);
  return yearEndCashFlow(state.players[0].holdings[0], state.players[0], macro);
}

describe('macro cards and cash flow', () => {
  it('加息 rate hike: every debt marker costs 2 this year', () => {
    let state = withHolding(quietGame('hike'), 0, '泰和保险');
    state = withPlayer(state, 0, { cash: 10, debt: 2 });
    expect(endYear(state).players[0].cash).toBe(10 + 1 + 3 - 2 * 2);
  });

  it('降息、科技泡沫、风平浪静 leave cash flows alone', () => {
    for (const macro of ['cut', 'bubble', 'calm'] as const) {
      expect(flow('泰和保险', macro)).toBe(3);
      expect(flow('量子芽', macro)).toBe(-1);
    }
  });

  it('通货膨胀 inflation: nobody earns deposit interest', () => {
    const rich = withPlayer(quietGame('inflation'), 0, { cash: 50 });
    expect(endYear(rich).players[0].cash).toBe(50);
    const calm = withPlayer(quietGame('calm'), 0, { cash: 50 });
    expect(endYear(calm).players[0].cash).toBe(55);
  });

  it('减税 tax cut: every mature company pays 1 more', () => {
    expect(flow('泰和保险', 'taxCut')).toBe(4);
    expect(flow('蜂巢数据', 'taxCut')).toBe(2);
    expect(flow('老友论坛', 'taxCut')).toBe(3);
  });

  it('经济衰退 recession: resources companies pay nothing, but losses are still paid', () => {
    expect(flow('金沙矿业', 'recession')).toBe(0);
    expect(flow('风谷氢能', 'recession')).toBe(-1);
    expect(flow('泰和保险', 'recession')).toBe(3);
  });

  it('大宗商品繁荣 commodity boom: positive resources cash flows double', () => {
    expect(flow('金沙矿业', 'boom')).toBe(8);
    expect(flow('风谷氢能', 'boom')).toBe(-1);
    expect(flow('泰和保险', 'boom')).toBe(3);
  });

  it('泡沫破裂 bubble bursts: every company losing money pays 1 more', () => {
    expect(flow('量子芽', 'burst')).toBe(-2);
    expect(flow('闪电钱包', 'burst')).toBe(0);
    expect(flow('泰和保险', 'burst')).toBe(3);
  });

  it('消费升级 consumer upgrade: every consumer company pays 1 more', () => {
    expect(flow('谷雨食品', 'consumerUpgrade')).toBe(4);
    expect(flow('气泡星球', 'consumerUpgrade')).toBe(0);
    expect(flow('泰和保险', 'consumerUpgrade')).toBe(3);
  });

  it('信贷紧缩 credit crunch: finance companies with positive cash flow pay 1 less', () => {
    expect(flow('泰和保险', 'creditCrunch')).toBe(2);
    expect(flow('闪电钱包', 'creditCrunch')).toBe(0);
    expect(flow('谷雨食品', 'creditCrunch')).toBe(3);
  });

  it('市场恐慌 panic: companies at risk 2 or more with positive cash flow pay 1 less', () => {
    expect(flow('青山铜业', 'panic')).toBe(3);
    // Risk 1 is below the line: the panic leaves it alone.
    expect(flow('金沙矿业', 'panic')).toBe(4);
    expect(flow('泰和保险', 'panic')).toBe(3);
    expect(flow('泰和保险', 'panic', { riskMod: 1 })).toBe(2);
    expect(flow('量子芽', 'panic')).toBe(-1);
  });

  it.each(INDUSTRIES)(
    '行业利空 headwind in %s: a lasting impairment marker on owned companies there',
    industry => {
      const names: Record<Industry, string> = {
        tech: '天枢半导体',
        consumer: '谷雨食品',
        finance: '泰和保险',
        resources: '金沙矿业',
      };
      let state = quietGame(`headwind-${industry}`);
      for (const name of Object.values(names))
        state = withHolding(state, 0, name);
      const hit = endYear(state).players[0].holdings.map(
        holding => holding.impairment
      );
      expect(hit).toEqual(
        INDUSTRIES.map(candidate => (candidate === industry ? 1 : 0))
      );
    }
  );

  it.each(INDUSTRIES)(
    '行业利好 tailwind in %s: a lasting efficiency marker on owned companies there',
    industry => {
      const names: Record<Industry, string> = {
        tech: '天枢半导体',
        consumer: '谷雨食品',
        finance: '泰和保险',
        resources: '金沙矿业',
      };
      let state = quietGame(`tailwind-${industry}`);
      for (const name of Object.values(names))
        state = withHolding(state, 0, name);
      const lifted = endYear(state).players[0].holdings.map(
        holding => holding.efficiency
      );
      expect(lifted).toEqual(
        INDUSTRIES.map(candidate => (candidate === industry ? 1 : 0))
      );
    }
  );

  it('structural cards only reach companies already owned at the settlement', () => {
    let state = withHolding(quietGame('tailwind-finance'), 0, '泰和保险');
    state = endYear(state);
    state = withHolding(state, 0, '安信担保');
    expect(
      state.players[0].holdings.map(holding => holding.efficiency)
    ).toEqual([1, 0]);
  });
});

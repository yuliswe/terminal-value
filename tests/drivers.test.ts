import { BASELINE } from '#src/game/constants';
import { GameError } from '#src/game/errors';
import { currentCashFlow, riskOf } from '#src/game/rules';
import type { Action, DriverType, GameState } from '#src/game/types';
import {
  act,
  calmYear,
  companyId,
  driverId,
  endYear,
  newGame,
  withHand,
  withHolding,
  withMacro,
  withPlayer,
} from '#tests/helpers';

type Table = { state: GameState; me: number };

/** The player to move holds these companies, these driver cards and 40 cash. */
function table(companies: string[], drivers: DriverType[]): Table {
  const start = newGame();
  const me = start.turn.playerIndex;
  let state = withPlayer(start, me, { cash: 40 });
  for (const name of companies) state = withHolding(state, me, name);
  const copies: Partial<Record<DriverType, number>> = {};
  const cardIds = drivers.map(type => {
    copies[type] = (copies[type] ?? 0) + 1;
    return driverId(type, copies[type]);
  });
  return { state: withHand(state, me, cardIds), me };
}

function play(
  state: GameState,
  type: DriverType,
  targets: Omit<
    Extract<Action, { type: 'playDriver' }>,
    'type' | 'cardId'
  > = {},
  copy = 1
): GameState {
  const begun =
    state.turn.stage.kind === 'operate'
      ? state
      : act(state, { type: 'operate' });
  return act(begun, {
    type: 'playDriver',
    cardId: driverId(type, copy),
    ...targets,
  });
}

describe('driver cards played in an operate action', () => {
  it('提升利润率 margin: an efficiency marker on a mature or declining company, cost 2', () => {
    const { state, me } = table(['泰和保险', '蜂巢数据'], ['margin']);
    const next = play(state, 'margin', { target: companyId('泰和保险') });
    expect(next.players[me].holdings[0].efficiency).toBe(1);
    expect(
      currentCashFlow(next.players[me].holdings[0], next.players[me])
    ).toBe(4);
    expect(next.players[me].cash).toBe(38);
    expect(next.discard).toContain(driverId('margin'));
    expect(() =>
      play(state, 'margin', { target: companyId('蜂巢数据') })
    ).toThrow(GameError);
  });

  it('规模效应 scale: an efficiency marker on a startup or growth company, cost 2', () => {
    const { state, me } = table(['泰和保险', '蜂巢数据'], ['scale']);
    const next = play(state, 'scale', { target: companyId('蜂巢数据') });
    expect(next.players[me].holdings[1].efficiency).toBe(1);
    expect(next.players[me].cash).toBe(38);
    expect(() =>
      play(state, 'scale', { target: companyId('泰和保险') })
    ).toThrow(GameError);
  });

  it('优化资本结构 cost of capital: risk −1 on any of your companies, cost 2', () => {
    const { state, me } = table(['蜂巢数据', '清源水务'], ['wacc']);
    const next = play(state, 'wacc', { target: companyId('蜂巢数据') });
    expect(riskOf(next.players[me].holdings[0])).toBe(1);
    expect(next.players[me].cash).toBe(38);
    expect(() =>
      play(state, 'wacc', { target: companyId('清源水务') })
    ).toThrow('风险已经是 0');
  });

  it('护城河 moat: risk −1 and lasting protection from shorts and headwinds, cost 3', () => {
    const { state, me } = table(['天枢半导体'], ['moat']);
    const next = play(state, 'moat', { target: companyId('天枢半导体') });
    expect(next.players[me].holdings[0]).toMatchObject({
      moat: true,
      riskMod: -1,
    });
    expect(next.players[me].cash).toBe(37);
    const ended = endYear(
      withMacro(act(next, { type: 'endOperate' }), 'headwind-tech')
    );
    expect(ended.players[me].holdings[0].impairment).toBe(0);
  });

  it('研发突破 growth investment: two free growth markers on a startup or growth company, within its track', () => {
    const { state, me } = table(['蜂巢数据', '泰和保险'], ['rnd', 'rnd']);
    const once = play(state, 'rnd', { target: companyId('蜂巢数据') });
    expect(once.players[me].holdings[0].growth).toBe(2);
    expect(once.players[me].cash).toBe(40);
    const twice = play(once, 'rnd', { target: companyId('蜂巢数据') }, 2);
    expect(twice.players[me].holdings[0].growth).toBe(3);
    expect(riskOf(twice.players[me].holdings[0])).toBe(1);
    expect(() => play(state, 'rnd', { target: companyId('泰和保险') })).toThrow(
      GameError
    );
  });

  it('协同效应 synergy: an efficiency marker on each of two companies in one industry, cost 1', () => {
    const { state, me } = table(
      ['泰和保险', '安信担保', '蜂巢数据'],
      ['synergy']
    );
    const next = play(state, 'synergy', {
      target: companyId('泰和保险'),
      target2: companyId('安信担保'),
    });
    expect(
      next.players[me].holdings.map(holding => holding.efficiency)
    ).toEqual([1, 1, 0]);
    expect(next.players[me].cash).toBe(39);
    expect(() =>
      play(state, 'synergy', {
        target: companyId('泰和保险'),
        target2: companyId('蜂巢数据'),
      })
    ).toThrow('同一行业');
    expect(() =>
      play(state, 'synergy', {
        target: companyId('泰和保险'),
        target2: companyId('泰和保险'),
      })
    ).toThrow('两家不同的公司');
  });

  it('重组 restructuring: clears every impairment marker and stops the decline, cost 3', () => {
    const { state, me } = table(['老友论坛', '泰和保险'], ['restructure']);
    state.players[me].holdings[0].impairment = 2;
    const next = play(calmYear(state), 'restructure', {
      target: companyId('老友论坛'),
    });
    expect(next.players[me].holdings[0]).toMatchObject({
      impairment: 0,
      restructured: true,
    });
    expect(next.players[me].cash).toBe(37);
    const ended = endYear(act(next, { type: 'endOperate' }));
    expect(ended.players[me].holdings[0].impairment).toBe(0);
    expect(() =>
      play(state, 'restructure', { target: companyId('泰和保险') })
    ).toThrow(GameError);
  });

  it('正常化盈利 normalized earnings: removes one impairment marker, cost 1', () => {
    const { state, me } = table(['天枢半导体'], ['normalize']);
    expect(() =>
      play(state, 'normalize', { target: companyId('天枢半导体') })
    ).toThrow('没有减值标记');
    state.players[me].holdings[0].impairment = 2;
    const next = play(state, 'normalize', { target: companyId('天枢半导体') });
    expect(next.players[me].holdings[0].impairment).toBe(1);
    expect(next.players[me].cash).toBe(39);
  });

  it('释放营运资本 working capital: 1 cash for each company you own', () => {
    const { state, me } = table(
      ['泰和保险', '安信担保', '蜂巢数据'],
      ['workingCapital']
    );
    expect(play(state, 'workingCapital').players[me].cash).toBe(43);
  });

  it('特别分红 dividend: a mature or declining company pays its current cash flow now', () => {
    const { state, me } = table(['中原银行', '蜂巢数据'], ['dividend']);
    state.players[me].holdings[0].efficiency = 1;
    const next = play(state, 'dividend', { target: companyId('中原银行') });
    expect(next.players[me].cash).toBe(46);
    expect(() =>
      play(state, 'dividend', { target: companyId('蜂巢数据') })
    ).toThrow(GameError);
  });

  it('尽职调查 due diligence: draw two cards', () => {
    const { state, me } = table([], ['dueDiligence']);
    const next = play(state, 'dueDiligence');
    expect(next.players[me].hand).toHaveLength(2);
    expect(next.deck).toHaveLength(state.deck.length - 2);
  });

  it('评级上调 and 评级下调 rating cards: move one industry multiple by 1 inside 6 to 10', () => {
    const { state } = table([], ['upgrade', 'downgrade']);
    const up = play(state, 'upgrade', { industry: 'tech' });
    expect(up.multiples.tech).toBe(10);
    const down = play(up, 'downgrade', { industry: 'resources' });
    expect(down.multiples.resources).toBe(7);
    const floor = { ...state, multiples: { ...BASELINE, finance: 6 } };
    expect(
      play(floor, 'downgrade', { industry: 'finance' }).multiples.finance
    ).toBe(6);
    expect(() => play(state, 'upgrade')).toThrow('请选择一个行业');
  });

  it('做空报告 short selling: risk +1 on a rival company, never above 4 and never your own', () => {
    const { state, me } = table(['泰和保险'], ['short']);
    const rival = (me + 1) % 4;
    const target = withHolding(state, rival, '蜂巢数据');
    const next = play(target, 'short', { target: companyId('蜂巢数据') });
    expect(riskOf(next.players[rival].holdings[0])).toBe(3);
    const maxed = withHolding(state, rival, '蜂巢数据', { riskMod: 2 });
    expect(() =>
      play(maxed, 'short', { target: companyId('蜂巢数据') })
    ).toThrow('风险已经是 4');
    expect(() =>
      play(state, 'short', { target: companyId('泰和保险') })
    ).toThrow('对手');
  });

  it('refuses a card the player cannot pay for, and cards meant for a sale or a purchase', () => {
    const poor = table(['泰和保险'], ['margin']);
    const broke = withPlayer(poor.state, poor.me, { cash: 1 });
    expect(() =>
      play(broke, 'margin', { target: companyId('泰和保险') })
    ).toThrow('现金不够');
    const { state } = table(['泰和保险'], ['controlPremium', 'illiquidity']);
    expect(() => play(state, 'controlPremium')).toThrow('出售或收购时');
    expect(() => play(state, 'illiquidity')).toThrow('出售或收购时');
  });
});

describe('driver cards played with a sale or a purchase', () => {
  it('控制权溢价 control premium: sells one multiple higher, not when already at 10', () => {
    const { state, me } = table(['蜂巢数据'], ['controlPremium']);
    const cardId = companyId('蜂巢数据');
    const next = act(state, {
      type: 'exit',
      cardId,
      mode: 'sell',
      controlPremium: true,
    });
    expect(next.players[me].cash).toBe(40 + 2 * 10);
    expect(next.players[me].hand).toHaveLength(0);
    expect(next.multiples.tech).toBe(BASELINE.tech - 1);
    const top = { ...state, multiples: { ...BASELINE, tech: 10 } };
    expect(() =>
      act(top, { type: 'exit', cardId, mode: 'sell', controlPremium: true })
    ).toThrow('已经是 10');
    const without = withHand(state, me, []);
    expect(() =>
      act(without, { type: 'exit', cardId, mode: 'sell', controlPremium: true })
    ).toThrow('手里没有');
  });

  it('流动性折价 illiquidity discount: the price falls by the price base', () => {
    const { state, me } = table([], ['illiquidity']);
    const cardId = companyId('中原银行');
    const holding = withHand(state, me, [cardId, driverId('illiquidity')]);
    const next = act(holding, { type: 'acquire', cardId, illiquidity: true });
    expect(next.players[me].cash).toBe(40 - (5 * 8 - 5));
    expect(next.players[me].hand).toHaveLength(0);
    expect(next.discard).toContain(driverId('illiquidity'));
  });
});

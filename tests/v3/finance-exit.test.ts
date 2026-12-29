import type { GameState } from '#src/v3/state';
import {
  dealCompany,
  dealDriver,
  give,
  id,
  play,
  scenario,
  setMacro,
  settle,
  step,
  withSides,
} from '#tests/v3/scenario';

const debt = (state: GameState, name: string): GameState =>
  step(state, { kind: 'issueDebt', cardId: id(name) });
const equity = (state: GameState, name: string): GameState =>
  step(state, { kind: 'issueEquity', cardId: id(name) });
const sell = (state: GameState, name: string, controlPremium = false): GameState =>
  step(state, { kind: 'sell', cardId: id(name), controlPremium });
const liquidate = (state: GameState, name: string): GameState =>
  step(state, { kind: 'liquidate', cardId: id(name) });

describe('financing', () => {
  it('puts a debt marker on a mature company for 20, as far as its cash flow carries', () => {
    const start = scenario();
    give(start, 0, '天枢精机');
    give(start, 0, '极点云');
    const state = debt(start, '天枢精机');
    expect(state.players[0].cash).toBe(120);
    expect(state.players[0].holdings[0].debt).toBe(1);
    expect(() => debt(state, '天枢精机')).toThrow('One issue');
    expect(() => debt(start, '极点云')).toThrow('cannot carry');
    const loaded = scenario();
    give(loaded, 0, '天枢精机', { debt: 1 });
    expect(() => debt(loaded, '天枢精机')).toThrow('cannot carry');
  });

  it('lets 江南银行 carry three markers', () => {
    const start = scenario();
    give(start, 0, '江南银行', { debt: 2 });
    expect(debt(start, '江南银行').players[0].holdings[0].debt).toBe(3);
  });

  it('adds what the macro card, 资产抵押 and 杠杆派 give to the proceeds', () => {
    const start = scenario();
    give(start, 0, '天枢精机');
    give(start, 0, '安居按揭');
    give(start, 0, '磐石软件');
    withSides(start, 0, 'L');
    setMacro(start, 'cut');
    expect(debt(start, '天枢精机').players[0].cash).toBe(100 + 20 + 6 + 8 + 3);
  });

  it('bars debt in a credit crunch and for 股权派, equity for 杠杆派', () => {
    const crunch = scenario();
    give(crunch, 0, '天枢精机');
    setMacro(crunch, 'credit');
    expect(() => debt(crunch, '天枢精机')).toThrow('cannot issue debt');
    const equityOnly = scenario();
    give(equityOnly, 0, '天枢精机');
    withSides(equityOnly, 0, 'E');
    expect(() => debt(equityOnly, '天枢精机')).toThrow('cannot issue debt');
    const leveraged = scenario();
    give(leveraged, 0, '磐石软件');
    withSides(leveraged, 0, 'L');
    expect(() => equity(leveraged, '磐石软件')).toThrow('cannot issue equity');
  });

  it('raises the sale base once, twice above the baseline, not at all below, plus 12 while young', () => {
    const start = scenario();
    give(start, 0, '绿洲存储');
    expect(equity(structuredClone(start), '绿洲存储').players[0].cash).toBe(100 + 7 + 12);
    const hot = structuredClone(start);
    hot.multiples.T = 11;
    expect(equity(hot, '绿洲存储').players[0].cash).toBe(100 + 14 + 12);
    const cold = structuredClone(start);
    cold.multiples.T = 7;
    const state = equity(cold, '绿洲存储');
    expect(state.players[0].cash).toBe(112);
    expect(state.players[0].holdings[0].diluted).toBe(true);
    expect(state.players[0].issuedEquityThisYear).toBe(true);
  });

  it('issues no equity on a declining or already diluted company', () => {
    const start = scenario();
    give(start, 0, '黑石煤业');
    give(start, 0, '磐石软件', { pillMarkers: 1 });
    expect(() => equity(start, '黑石煤业')).toThrow('cannot issue equity');
    expect(() => equity(start, '磐石软件')).toThrow('cannot issue equity');
  });

  it('pays 国望证券 when another player issues', () => {
    const start = scenario();
    give(start, 0, '天枢精机');
    give(start, 1, '国望证券');
    give(start, 1, '磐石软件');
    expect(debt(start, '天枢精机').players[1].cash).toBe(103);
  });

  it('repays markers for 20 each, alone or beside an issue', () => {
    const start = scenario();
    give(start, 0, '北原石油', { debt: 2 });
    give(start, 0, '磐石软件');
    const state = play(
      start,
      { kind: 'repay', cardId: id('北原石油') },
      { kind: 'repay', cardId: id('北原石油') },
      { kind: 'issueEquity', cardId: id('磐石软件') }
    );
    expect(state.players[0].cash).toBe(100 - 40 + 6);
    expect(state.players[0].holdings[0].debt).toBe(0);
    expect(state.players[0].usedSlots).toEqual(['finance']);
  });
});

describe('exits', () => {
  it('sells for the sale base times the multiple, which then drops a cell', () => {
    const start = scenario();
    give(start, 0, '磐石软件');
    const state = sell(start, '磐石软件');
    expect(state.players[0].cash).toBe(154);
    expect(state.multiples.T).toBe(7);
    expect(state.players[0]).toMatchObject({ exits: 1, holdings: [], usedSlots: ['exit'] });
    expect(state.companyDiscard).toContain(id('磐石软件'));
  });

  it('keeps a company bought this year locked, except declining ones and a few others', () => {
    const start = scenario();
    give(start, 0, '磐石软件', { isNew: true, age: 0 });
    give(start, 0, '黑石煤业', { isNew: true, age: 0 });
    give(start, 0, '蓝湾风电', { isNew: true, age: 0 });
    give(start, 0, '天枢精机');
    expect(() => sell(start, '磐石软件')).toThrow('locked');
    expect(() => liquidate(start, '磐石软件')).toThrow('locked');
    expect(liquidate(start, '黑石煤业').players[0].cash).toBe(110);
    expect(sell(start, '蓝湾风电').players[0].holdings).toHaveLength(3);
    withSides(start, 0, 'SHORT');
    // 短线派: no lock, and 6 more on every sale.
    expect(sell(start, '磐石软件').players[0].cash).toBe(160);
  });

  it('repays debt out of the proceeds first and owes what is left over', () => {
    const start = scenario();
    give(start, 0, '磐石软件', { debt: 1 });
    expect(sell(start, '磐石软件').players[0].cash).toBe(134);
    const short = scenario(2, 3);
    give(short, 0, '白桦林场', { debt: 1 });
    // Liquidation 6 + 8 from 壳资源 = 14 against 20 of debt.
    const state = liquidate(short, '白桦林场');
    expect(state.players[0]).toMatchObject({ cash: 0, owed: 3 });
  });

  it('only liquidates a company with a pill marker on it, by choice or in a default', () => {
    const start = scenario();
    give(start, 0, '磐石软件', { pillMarkers: 1 });
    expect(() => sell(start, '磐石软件')).toThrow('under a poison pill');
    expect(liquidate(start, '磐石软件').players[0].cash).toBe(104);
    const diluted = scenario();
    give(diluted, 0, '磐石软件', { diluted: true });
    expect(sell(diluted, '磐石软件').players[0].cash).toBe(100 + 54);
    const broke = scenario(2, 0);
    give(broke, 0, '量子芽');
    give(broke, 0, '磐石软件', { pillMarkers: 2, impairment: 4 });
    let state = settle(broke);
    while (state.pending[0]?.kind === 'reinvest')
      state = step(state, { kind: 'finishReinvest' });
    expect(state.pending[0]).toMatchObject({ kind: 'default', playerIndex: 0 });
    const after = step(state, { kind: 'default', cardId: id('磐石软件') });
    expect(after.companyDiscard).toContain(id('磐石软件'));
  });

  it('only liquidates a company whose sale base is 0, or for 长线派', () => {
    const start = scenario();
    give(start, 0, '黑石煤业', { impairment: 3 });
    expect(() => sell(start, '黑石煤业')).toThrow('only be liquidated');
    const long = scenario();
    give(long, 0, '磐石软件');
    withSides(long, 0, 'LONG');
    expect(() => sell(long, '磐石软件')).toThrow('only lets you liquidate');
    expect(liquidate(long, '磐石软件').players[0].cash).toBe(104);
  });

  it('reads a cell higher with 控制权溢价 and with 并购标的, and both stack', () => {
    const start = scenario();
    give(start, 0, '磐石软件');
    dealDriver(start, 0, 'ctrl');
    expect(sell(start, '磐石软件', true).players[0].cash).toBe(100 + 6 * 11);
    const target = scenario();
    give(target, 0, '康桥生物');
    give(target, 0, '江南银行');
    dealDriver(target, 0, 'ctrl');
    expect(sell(structuredClone(target), '康桥生物').players[0].cash).toBe(100 + 5 * 11);
    expect(sell(target, '康桥生物', true).players[0].cash).toBe(100 + 5 * 13);
    const top = scenario();
    give(top, 0, '磐石软件');
    dealDriver(top, 0, 'ctrl');
    top.multiples.T = 13;
    expect(() => sell(top, '磐石软件', true)).toThrow('any higher');
  });

  it('pays the exit skills on a sale', () => {
    const consol = scenario();
    give(consol, 0, '立方代工');
    give(consol, 0, '天枢精机');
    const merged = sell(consol, '立方代工');
    // Sale base 7 at ×7, plus 6, and the multiple stays.
    expect(merged.players[0].cash).toBe(100 + 49 + 6);
    expect(merged.multiples.I).toBe(7);

    const premium = scenario();
    give(premium, 0, '轻骑电动', { growth: 2 });
    give(premium, 0, '青柠电子厂');
    give(premium, 0, '黑石煤业');
    // Cash flow 2 + 6 + 4 = 12 beats the price base of 9; 4 a growth marker on top.
    expect(sell(premium, '轻骑电动').players[0].cash).toBe(100 + 12 * 7 + 8);

    const story = scenario();
    give(story, 0, '极点云');
    give(story, 0, '黑石煤业');
    expect(sell(story, '极点云').players[0].cash).toBe(100 + (6 + 3) * 9);

    const carve = scenario();
    give(carve, 0, '青山铜业');
    give(carve, 0, '黑石煤业');
    const carved = sell(carve, '青山铜业');
    expect(carved.players[0].cash).toBe(100 + 8 * 7 + 4);
    expect(carved.players[0].hand).toHaveLength(2);

    const licence = scenario();
    give(licence, 0, '远山医疗');
    give(licence, 0, '江南银行');
    give(licence, 0, '百草堂');
    // Cash flow 2 + 4 for two supplied needs equals the price base of 6.
    expect(sell(licence, '远山医疗').players[0].cash).toBe(100 + 6 * 9 + 4);
  });

  it('pays 6 more for young companies in an IPO wave', () => {
    const start = scenario();
    give(start, 0, '蜂巢数据');
    setMacro(start, 'ipo');
    expect(sell(start, '蜂巢数据').players[0].cash).toBe(100 + 5 * 9 + 6);
  });

  it('pays other players’ 交易抽成 and your own 残值', () => {
    const start = scenario();
    give(start, 0, '磐石软件');
    give(start, 0, '邮路代办');
    give(start, 1, '海角交易所');
    give(start, 1, '北辰游戏');
    const state = sell(start, '磐石软件');
    expect(state.players[0].cash).toBe(154 + 5);
    expect(state.players[1].cash).toBe(103);
  });

  it('pays the liquidation skills', () => {
    const hidden = scenario();
    give(hidden, 0, '沃土化肥');
    expect(liquidate(hidden, '沃土化肥').players[0].cash).toBe(124);
    const fresh = scenario();
    give(fresh, 0, '沃土化肥', { isNew: true, age: 0 });
    expect(liquidate(fresh, '沃土化肥').players[0].cash).toBe(112);

    const realty = scenario();
    give(realty, 0, '霓虹影院', { impairment: 2 });
    expect(liquidate(realty, '霓虹影院').players[0].cash).toBe(100 + 12 + 8);

    const replace = scenario();
    give(replace, 0, '河西水泥', { pricePaid: 14 });
    expect(liquidate(replace, '河西水泥').players[0].cash).toBe(114);

    const breakup = scenario();
    give(breakup, 0, '青柠电子厂');
    const broken = liquidate(breakup, '青柠电子厂');
    expect(broken.players[0].cash).toBe(109);
    expect(broken.players[0].hand).toHaveLength(2);
    expect(broken.multiples.I).toBe(7);
  });

  it('lets a full portfolio buy one company from hand right after an exit', () => {
    const start = scenario(2, 200);
    for (const name of ['磐石软件', '天枢精机', '黑石煤业', '江南银行', '西岭电网'])
      give(start, 0, name);
    dealCompany(start, 0, '微光芯片');
    dealCompany(start, 0, '量子芽');
    const sold = sell(start, '磐石软件');
    expect(sold.turn?.freeAcquire).toBe(true);
    const state = step(sold, { kind: 'acquire', cardId: id('微光芯片') });
    expect(state.players[0].holdings).toHaveLength(5);
    expect(state.players[0].usedSlots).toEqual(['exit']);
    expect(state.players[0].acquiredThisYear).toBe(false);
    expect(() => step(state, { kind: 'acquire', cardId: id('量子芽') })).toThrow();
  });

  it('gives the same purchase to 市场定价派 after any exit and to 壳资源 after its liquidation', () => {
    const plain = scenario();
    give(plain, 0, '磐石软件');
    expect(sell(structuredClone(plain), '磐石软件').turn?.freeAcquire).toBe(false);
    withSides(plain, 0, 'K');
    expect(sell(plain, '磐石软件').turn?.freeAcquire).toBe(true);
    const shell = scenario();
    give(shell, 0, '白桦林场');
    const state = liquidate(shell, '白桦林场');
    expect(state.players[0].cash).toBe(114);
    expect(state.turn?.freeAcquire).toBe(true);
  });
});

describe('outsourcing', () => {
  const order = (state: GameState, supplierName = '黑石煤业'): GameState =>
    step(state, {
      kind: 'order',
      cardId: id('天枢精机'),
      need: 'energy',
      supplier: 1,
      supplierCardId: id(supplierName),
    });

  it('places an order with another player’s supplier without spending the action', () => {
    const start = scenario();
    give(start, 0, '天枢精机');
    give(start, 1, '黑石煤业');
    const state = order(start);
    expect(state.players[0].holdings[0].orders).toEqual({
      energy: { supplier: 1, cardId: id('黑石煤业') },
    });
    expect(state.turn?.slot).toBeNull();
    expect(() => order(state)).toThrow('already supplied');
    const cancelled = step(state, { kind: 'cancelOrder', cardId: id('天枢精机'), need: 'energy' });
    expect(cancelled.players[0].holdings[0].orders).toEqual({});
  });

  it('gives each supplier card one order, and none for what you supply yourself', () => {
    const start = scenario(3);
    give(start, 0, '天枢精机');
    give(start, 1, '黑石煤业');
    give(start, 2, '极点云', {
      orders: { energy: { supplier: 1, cardId: id('黑石煤业') } },
    });
    expect(() => order(start)).toThrow('already has an order');
    const own = scenario();
    give(own, 0, '天枢精机');
    give(own, 0, '西岭电网');
    give(own, 1, '黑石煤业');
    expect(() => order(own)).toThrow('already supplied');
    const wrong = scenario();
    give(wrong, 0, '天枢精机');
    give(wrong, 1, '磐石软件');
    expect(() => order(wrong, '磐石软件')).toThrow('does not provide');
  });

  it('breaks the order when either company leaves', () => {
    const start = scenario();
    give(start, 0, '天枢精机', {
      orders: { energy: { supplier: 1, cardId: id('黑石煤业') } },
    });
    give(start, 1, '黑石煤业');
    const state = play(
      start,
      { kind: 'pass', slot: 'research' },
      { kind: 'endTurn' },
      { kind: 'liquidate', cardId: id('黑石煤业') }
    );
    expect(state.players[0].holdings[0].orders).toEqual({});
  });
});

import { growStep, stepBlock } from '#src/v3/growth';
import { legalOptions } from '#src/v3/options';
import { cashFlowOf, driverCost, riskOf, stageOf, trackLength } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import type { DriverType, SideId } from '#src/v3/types';
import { playRandomly } from '#tests/v3/playRandomly';
import {
  dealCompany,
  dealDriver,
  give,
  id,
  play,
  scenario,
  settle,
  step,
  withSides,
} from '#tests/v3/scenario';

function drive(
  state: GameState,
  type: DriverType,
  target?: string,
  customer?: string
): GameState {
  const cardId = dealDriver(state, 0, type);
  return step(state, {
    kind: 'playDriver',
    cardId,
    target: target && id(target),
    customer: customer && id(customer),
  });
}

describe('driver cards', () => {
  it('puts an efficiency marker on the right kind of company', () => {
    const start = scenario();
    give(start, 0, '磐石软件');
    give(start, 0, '极点云');
    const margin = drive(structuredClone(start), 'margin', '磐石软件');
    expect(margin.players[0].holdings[0].efficiency).toBe(1);
    expect(margin.players[0].cash).toBe(92);
    expect(() => drive(structuredClone(start), 'margin', '极点云')).toThrow('mature');
    const scale = drive(structuredClone(start), 'scale', '极点云');
    expect(scale.players[0].holdings[1].efficiency).toBe(1);
    expect(() => drive(structuredClone(start), 'scale', '磐石软件')).toThrow('startup');
  });

  it('lowers risk with 优化资本结构 and adds a moat with 护城河', () => {
    const start = scenario();
    give(start, 0, '天枢精机');
    const wacc = drive(structuredClone(start), 'wacc', '天枢精机');
    expect(riskOf(wacc.players[0], wacc.players[0].holdings[0])).toBe(1);
    expect(wacc.players[0].cash).toBe(94);
    const moat = drive(structuredClone(start), 'moat', '天枢精机');
    expect(moat.players[0].holdings[0]).toMatchObject({ moat: true, riskMod: -1 });
    expect(moat.players[0].cash).toBe(90);
  });

  it('waives a reinvestment, restructures, and removes an impairment', () => {
    const start = scenario();
    give(start, 0, '极点云');
    give(start, 0, '黑石煤业', { impairment: 2 });
    const rnd = drive(structuredClone(start), 'rnd', '极点云');
    expect(rnd.players[0].holdings[0].freeReinvest).toBe(true);
    const restructured = drive(structuredClone(start), 'restr', '黑石煤业');
    expect(restructured.players[0].holdings[1]).toMatchObject({
      impairment: 0,
      restructured: true,
    });
    expect(restructured.players[0].cash).toBe(85);
    expect(() => drive(structuredClone(start), 'restr', '极点云')).toThrow('declining');
    const normal = drive(structuredClone(start), 'norm', '黑石煤业');
    expect(normal.players[0].holdings[1].impairment).toBe(1);
    expect(() => drive(structuredClone(start), 'norm', '极点云')).toThrow('No impairment');
  });

  it('marks both ends of a supply link with 协同效应', () => {
    const start = scenario();
    give(start, 0, '黑石煤业');
    give(start, 0, '天枢精机');
    give(start, 0, '磐石软件');
    const state = drive(structuredClone(start), 'syn', '黑石煤业', '天枢精机');
    expect(state.players[0].holdings.map(h => h.efficiency)).toEqual([1, 1, 0]);
    expect(() => drive(structuredClone(start), 'syn', '磐石软件', '天枢精机')).toThrow('supplies');
  });

  it('pays out working capital, a special dividend and two cards', () => {
    const start = scenario();
    give(start, 0, '磐石软件');
    give(start, 0, '极点云');
    expect(drive(structuredClone(start), 'wc').players[0].cash).toBe(104);
    expect(drive(structuredClone(start), 'div', '磐石软件').players[0].cash).toBe(107);
    expect(drive(structuredClone(start), 'dd').players[0].hand).toHaveLength(2);
  });

  it('plays two a turn, three for 主动派 at 2 less each', () => {
    const start = scenario();
    give(start, 0, '磐石软件');
    const two = drive(drive(start, 'margin', '磐石软件'), 'wacc', '磐石软件');
    expect(() => drive(structuredClone(two), 'wc')).toThrow('At most 2');
    withSides(two, 0, 'ACT');
    expect(drive(two, 'wc').players[0].cash).toBe(100 - 8 - 6 + 2);
    const cheap = scenario();
    give(cheap, 0, '磐石软件');
    withSides(cheap, 0, 'ACT');
    expect(drive(cheap, 'margin', '磐石软件').players[0].cash).toBe(94);
  });

  it('does not play 控制权溢价 or 流动性折价 in an operate action', () => {
    expect(() => drive(scenario(), 'ctrl')).toThrow('not played');
  });
});

describe('active skills', () => {
  const use = (state: GameState, name: string, more = {}): GameState =>
    step(state, { kind: 'useSkill', cardId: id(name), ...more });

  it('moves any multiple a cell either way with 分析师覆盖', () => {
    const start = scenario();
    give(start, 0, '星图软件');
    expect(() => use(start, '星图软件', { industry: 'R', up: true })).toThrow('needs');
    give(start, 0, '江南银行');
    expect(use(start, '星图软件', { industry: 'R', up: true }).multiples.R).toBe(9);
    expect(use(start, '星图软件', { industry: 'H', up: false }).multiples.H).toBe(7);
  });

  it('pays 10 for an impairment with 清算分红, once a year', () => {
    const start = scenario();
    give(start, 0, '北辰游戏');
    const state = use(start, '北辰游戏');
    expect(state.players[0].cash).toBe(110);
    expect(state.players[0].holdings[0].impairment).toBe(1);
    expect(() => use(state, '北辰游戏')).toThrow('used this year');
    const spent = scenario();
    give(spent, 0, '北辰游戏', { impairment: 5 });
    expect(() => use(spent, '北辰游戏')).toThrow('below 2');
  });

  it('pays 2 a company with 营运资本', () => {
    const start = scenario();
    give(start, 0, '九州药运');
    give(start, 0, '百草堂');
    expect(use(start, '九州药运').players[0].cash).toBe(104);
  });

  it('stops the decline with 困境反转 and keeps the markers', () => {
    const start = scenario();
    give(start, 0, '回春堂药厂', { impairment: 2 });
    const state = use(start, '回春堂药厂');
    expect(state.players[0].cash).toBe(88);
    expect(state.players[0].holdings[0]).toMatchObject({ restructured: true, impairment: 2 });
    expect(() => use(state, '回春堂药厂')).toThrow();
  });

  describe('管理层更换', () => {
    /** 谷雨食品 with its need supplied, and one company of each kind beside it. */
    const managed = (cash = 100): GameState => {
      const start = scenario(2, cash);
      give(start, 0, '谷雨食品');
      give(start, 0, '金沙矿业');
      give(start, 0, '黑石煤业', { debt: 1 });
      give(start, 0, '远航重工');
      give(start, 0, '轻骑电动');
      give(start, 0, '极光电池');
      return start;
    };
    const targets = (state: GameState): string[] =>
      legalOptions(state).flatMap(({ action }) =>
        action.kind === 'useSkill' && action.target ? [action.target] : []
      );

    it('pays 14 for an efficiency marker and 1 less risk', () => {
      const state = use(managed(), '谷雨食品', { target: id('黑石煤业') });
      const [player] = state.players;
      expect(player.cash).toBe(86);
      expect(player.holdings[2]).toMatchObject({ efficiency: 1, riskMod: -1 });
      expect(riskOf(player, player.holdings[2])).toBe(3);
      expect(() => use(state, '谷雨食品', { target: id('远航重工') })).toThrow('used this year');
    });

    it('takes only mature and declining companies at risk 2 or more', () => {
      expect(targets(managed())).toEqual([id('黑石煤业'), id('远航重工')]);
      const start = managed();
      expect(() => use(start, '谷雨食品', { target: id('金沙矿业') })).toThrow('risk 2');
      expect(() => use(start, '谷雨食品', { target: id('轻骑电动') })).toThrow('mature');
      expect(() => use(start, '谷雨食品', { target: id('极光电池') })).toThrow('mature');
      expect(() => use(start, '谷雨食品')).toThrow('Choose');
      // The stage now, not the printed one: 轻骑电动 grown up, its risk held at 2.
      Object.assign(start.players[0].holdings[4], { growth: 3 });
      expect(targets(start)).toContain(id('轻骑电动'));
    });

    it('takes its own company when that qualifies', () => {
      const start = managed();
      start.players[0].holdings[0].riskMod = 1;
      expect(targets(start)).toContain(id('谷雨食品'));
      const [own] = use(start, '谷雨食品', { target: id('谷雨食品') }).players[0].holdings;
      expect(own).toMatchObject({ efficiency: 1, riskMod: 0 });
    });

    it('is not offered without 14 cash, a target, or its need', () => {
      expect([targets(managed(13)).length, targets(managed(14)).length]).toEqual([0, 2]);
      const none = scenario();
      give(none, 0, '谷雨食品');
      give(none, 0, '金沙矿业');
      expect(targets(none)).toEqual([]);
      const unsupplied = scenario();
      give(unsupplied, 0, '谷雨食品');
      give(unsupplied, 0, '远航重工');
      expect(targets(unsupplied)).toEqual([]);
    });
  });

  it('lifts its own industry and pays 4 with 新品发布', () => {
    const start = scenario();
    give(start, 0, '恒星硬件');
    give(start, 0, '青柠电子厂');
    const state = use(start, '恒星硬件');
    expect(state.multiples.I).toBe(9);
    expect(state.players[0].cash).toBe(104);
  });

  it('buys back one dilution marker of either side for 15', () => {
    const start = scenario();
    give(start, 0, '四方包装');
    give(start, 0, '磐石软件', { diluted: true, pillMarkers: 2 });
    const plain = use(structuredClone(start), '四方包装', { target: id('磐石软件') });
    expect(plain.players[0].holdings[1]).toMatchObject({ diluted: false, pillMarkers: 2 });
    expect(plain.players[0].cash).toBe(85);
    const pill = use(structuredClone(start), '四方包装', {
      target: id('磐石软件'),
      pillSide: true,
    });
    expect(pill.players[0].holdings[1]).toMatchObject({ diluted: true, pillMarkers: 1 });
    expect(() => use(start, '四方包装', { target: id('四方包装') })).toThrow('No dilution');
  });

  it('offers 回购 only for the sides a company carries', () => {
    const start = scenario();
    give(start, 0, '四方包装');
    give(start, 0, '磐石软件', { pillMarkers: 2 });
    give(start, 0, '黑石煤业', { diluted: true });
    const uses = legalOptions(start)
      .map(option => option.action)
      .filter(action => action.kind === 'useSkill');
    expect(uses).toEqual([
      { kind: 'useSkill', cardId: id('四方包装'), target: id('磐石软件'), pillSide: true },
      { kind: 'useSkill', cardId: id('四方包装'), target: id('黑石煤业'), pillSide: false },
    ]);
  });

  it('does not play 恶意收购, which belongs to the acquire action', () => {
    const start = scenario();
    give(start, 0, '磐石软件');
    const cardId = dealDriver(start, 0, 'raid');
    expect(() =>
      step(start, { kind: 'playDriver', cardId, target: id('磐石软件') })
    ).toThrow('not played in an operate action');
  });

  it('liquidates at once for 6 more with 退出期权, which counts as an exit', () => {
    const start = scenario();
    give(start, 0, '老矿钢铁');
    give(start, 0, '邮路代办');
    const state = use(start, '老矿钢铁');
    expect(state.players[0].cash).toBe(100 + 10 + 6 + 5);
    expect(state.players[0].exits).toBe(1);
    expect(state.players[0].usedSlots).toEqual(['operate']);
    expect(state.turn?.freeAcquire).toBe(false);
  });

  it('pays 12 once a game with 售后回租', () => {
    const start = scenario();
    give(start, 0, '铁马车桥');
    const state = use(start, '铁马车桥');
    expect(state.players[0].cash).toBe(112);
    expect(state.players[0].holdings[0]).toMatchObject({ impairment: 1, onceUsed: true });
    state.players[0].holdings[0].skillUsedThisYear = false;
    expect(() => use(state, '铁马车桥')).toThrow('once a game');
  });

  it('pays the industry multiple with 股权质押', () => {
    const start = scenario();
    give(start, 0, '永安租赁');
    give(start, 0, '天枢精机');
    start.multiples.F = 11;
    expect(use(start, '永安租赁').players[0].cash).toBe(111);
  });

  it('cashes in the liquidation value with 资产证券化', () => {
    const start = scenario();
    give(start, 0, '荒原油砂');
    const state = use(start, '荒原油砂');
    expect(state.players[0].cash).toBe(111);
    expect(state.players[0].holdings[0].liquidationSpent).toBe(true);
    const liquidated = play(
      state,
      { kind: 'endTurn' },
      { kind: 'pass', slot: 'operate' },
      { kind: 'endTurn' },
      { kind: 'liquidate', cardId: id('荒原油砂') }
    );
    expect(liquidated.players[0].cash).toBe(111);
  });

  it('uses two skills an action, one for 主动派', () => {
    const start = scenario();
    give(start, 0, '北辰游戏');
    give(start, 0, '铁马车桥');
    give(start, 0, '荒原油砂');
    const two = use(use(start, '北辰游戏'), '铁马车桥');
    expect(() => use(two, '荒原油砂')).toThrow('At most 2');
    const active = scenario();
    give(active, 0, '北辰游戏');
    give(active, 0, '铁马车桥');
    withSides(active, 0, 'ACT');
    expect(() => use(use(active, '北辰游戏'), '铁马车桥')).toThrow('At most 1');
  });
});

describe('what a driver card costs', () => {
  const passive = (cash = 100): GameState => {
    const start = scenario(2, cash);
    withSides(start, 0, 'PAS');
    return start;
  };

  it('is 2 more for 被动派, 0 included, and the printed cost with 成本领先', () => {
    const start = passive();
    give(start, 0, '磐石软件');
    expect(drive(structuredClone(start), 'margin', '磐石软件').players[0].cash).toBe(90);
    expect(drive(structuredClone(start), 'dd').players[0].cash).toBe(98);
    const [seat] = start.players;
    expect([0, 1, 8].map(cost => driverCost(seat, cost))).toEqual([2, 3, 10]);
    give(start, 0, '精工轴承');
    give(start, 0, '金沙矿业');
    expect([0, 1, 8].map(cost => driverCost(seat, cost))).toEqual([0, 1, 8]);
    seat.sides = [];
    expect([0, 1, 8].map(cost => driverCost(seat, cost))).toEqual([0, 0, 6]);
    seat.sides = ['ACT'];
    expect([0, 3, 8].map(cost => driverCost(seat, cost))).toEqual([0, 0, 4]);
  });

  it('has to be in hand: a card that cannot be paid for is no option', () => {
    const offered = (cash: number): boolean => {
      const start = passive(cash);
      dealDriver(start, 0, 'dd');
      return legalOptions(start).some(({ action }) => action.kind === 'playDriver');
    };
    expect([offered(1), offered(2)]).toEqual([false, true]);
  });

  it('comes on top of the price with 流动性折价, and into what the company cost', () => {
    // 磐石软件 at x9 is 54; 6 less with the card.
    const buy = (cash: number, card = true): GameState => {
      const start = passive(cash);
      dealCompany(start, 0, '磐石软件');
      if (card) dealDriver(start, 0, 'illiq');
      return start;
    };
    const action = { kind: 'acquire' as const, cardId: id('磐石软件'), illiquidity: true };
    const offered = (state: GameState): boolean =>
      legalOptions(state).some(
        option => option.action.kind === 'acquire' && option.action.illiquidity === true
      );
    expect([offered(buy(49)), offered(buy(50))]).toEqual([false, true]);
    expect(() => step(buy(49), action)).toThrow('Not enough cash');
    const [player] = step(buy(60), action).players;
    expect(player.cash).toBe(60 - 48 - 2);
    expect(player.holdings[0]).toMatchObject({ paid: 50, pricePaid: 48 });
    const free = buy(60);
    free.players[0].sides = [];
    expect(step(free, action).players[0].holdings[0].paid).toBe(48);
  });

  it('is paid with 控制权溢价 before the money of the sale arrives', () => {
    const sale = (cash: number): GameState => {
      const start = passive(cash);
      give(start, 0, '磐石软件');
      dealDriver(start, 0, 'ctrl');
      return start;
    };
    const action = { kind: 'sell' as const, cardId: id('磐石软件'), controlPremium: true };
    const offered = (state: GameState): boolean =>
      legalOptions(state).some(
        option => option.action.kind === 'sell' && option.action.controlPremium === true
      );
    expect([offered(sale(1)), offered(sale(2))]).toEqual([false, true]);
    expect(() => step(sale(1), action)).toThrow('Not enough cash');
    expect(step(sale(2), action).players[0].cash).toBe(6 * 11);
  });

  it('is paid for 恶意收购 whatever the answer, and not when it is swapped', () => {
    const raid = (cash: number): GameState => {
      const start = passive(cash);
      give(start, 1, '磐石软件');
      start.multiples.T = 7;
      dealDriver(start, 0, 'raid');
      return start;
    };
    const offers = (state: GameState): number =>
      legalOptions(state).filter(({ action }) => action.kind === 'hostile').length;
    expect([offers(raid(67)), offers(raid(68))]).toEqual([0, 1]);
    const action = { kind: 'hostile' as const, owner: 1, cardId: id('磐石软件'), offer: 66 };
    expect(() => step(raid(67), action)).toThrow('Not enough cash');
    const asked = step(raid(100), action);
    expect(asked.players[0].cash).toBe(98);
    const refused = step(asked, { kind: 'takeover', accept: false });
    expect(refused.players[0].cash).toBe(98);
    const accepted = step(asked, { kind: 'takeover', accept: true });
    expect(accepted.players[0].cash).toBe(32);
    expect(accepted.players[0].holdings[0]).toMatchObject({ paid: 68, pricePaid: 66 });
    expect(step(raid(1), { kind: 'discardRaid' }).players[0].cash).toBe(1);
  });

  it('counts for a company bought this year as it was paid', () => {
    const paid = (...sides: SideId[]): number => {
      const start = scenario();
      give(start, 0, '磐石软件', { isNew: true, paid: 54 });
      withSides(start, 0, ...sides);
      return drive(start, 'margin', '磐石软件').players[0].holdings[0].paid;
    };
    expect([paid(), paid('ACT'), paid('PAS')]).toEqual([62, 60, 64]);
  });
});

describe('efficiency markers and acceleration', () => {
  it('never offers a marker for cash', () => {
    const kinds = new Set<string>();
    playRandomly(3, 11, state => {
      for (const { action } of legalOptions(state)) kinds.add(action.kind);
    });
    expect(kinds.has('playDriver') && kinds.has('accelerate')).toBe(true);
    expect(kinds.has('buyEfficiency')).toBe(false);
  });

  it('keeps markers bought before the rule changed, in a room saved back then', () => {
    const start = scenario();
    give(start, 0, '磐石软件', { efficiency: 2 });
    const saved = JSON.parse(JSON.stringify(start)) as GameState;
    Object.assign(saved.players[0].holdings[0], { boughtEfficiency: 2 });
    Object.assign(saved.turn!, { boughtEfficiency: true });
    const next = settle(saved);
    expect(next.year).toBe(3);
    expect(cashFlowOf(next.players[0], next.players[0].holdings[0])).toBe(11);
  });

  it('accelerates for the reinvestment plus 6', () => {
    const start = scenario();
    give(start, 0, '极点云');
    const state = step(start, { kind: 'accelerate', cardId: id('极点云') });
    expect(state.players[0].cash).toBe(100 - 14);
    expect(state.players[0].holdings[0]).toMatchObject({ growth: 1, stepsThisYear: 1 });
    expect(cashFlowOf(state.players[0], state.players[0].holdings[0])).toBe(6);
    expect(() => step(state, { kind: 'accelerate', cardId: id('极点云') })).toThrow();
    expect(state.players[0].operatedThisYear).toBe(true);
  });

  it('charges 2 more below the baseline and at least 7 when the reinvestment is waived', () => {
    const cold = scenario();
    give(cold, 0, '极点云');
    cold.multiples.T = 7;
    expect(step(cold, { kind: 'accelerate', cardId: id('极点云') }).players[0].cash).toBe(84);
    const angel = scenario();
    give(angel, 0, '野莓茶饮');
    give(angel, 0, '金沙矿业');
    expect(step(angel, { kind: 'accelerate', cardId: id('野莓茶饮') }).players[0].cash).toBe(93);
  });

  it('cannot cross the upgrade line until every need is supplied', () => {
    const start = scenario();
    const cloud = give(start, 0, '极点云', { growth: 1 });
    expect(stepBlock(start.players[0], cloud)).toBe('needs');
    expect(() => step(start, { kind: 'accelerate', cardId: id('极点云') })).toThrow('cannot grow');
    give(start, 0, '黑石煤业');
    const state = step(start, { kind: 'accelerate', cardId: id('极点云') });
    const [grown] = state.players[0].holdings;
    expect(stageOf(grown)).toBe('M');
    expect(riskOf(state.players[0], grown)).toBe(1);
    // 3 + 6 from the track + 2 for the supplied need.
    expect(cashFlowOf(state.players[0], grown)).toBe(11);
  });

  it('counts an order as supplying the need', () => {
    const start = scenario();
    give(start, 0, '极点云', { growth: 1 });
    give(start, 1, '黑石煤业');
    const state = play(
      start,
      { kind: 'order', cardId: id('极点云'), need: 'energy', supplier: 1, supplierCardId: id('黑石煤业') },
      { kind: 'accelerate', cardId: id('极点云') }
    );
    // Outsourcing supplies the need but adds no cash flow.
    expect(cashFlowOf(state.players[0], state.players[0].holdings[0])).toBe(9);
  });
});

describe('what an upgrade sets off', () => {
  it('places an efficiency marker for 经营杠杆', () => {
    const state = scenario();
    const chip = give(state, 0, '微光芯片', { growth: 1 });
    give(state, 0, '天枢精机');
    growStep(state, 0, chip);
    expect(chip.efficiency).toBe(1);
    expect(stageOf(chip)).toBe('G');
  });

  it('lifts the industry a cell for 估值重估, at each of its two upgrades', () => {
    const state = scenario();
    const ai = give(state, 0, '灵犀智能', { growth: 1 });
    give(state, 0, '磐石软件');
    growStep(state, 0, ai);
    expect(state.multiples.T).toBe(11);
    ai.stepsThisYear = 0;
    growStep(state, 0, ai);
    growStep(state, 0, ai);
    expect(stageOf(ai)).toBe('M');
    expect(state.multiples.T).toBe(13);
  });

  it('draws two cards for 知识产权', () => {
    const state = scenario();
    const needle = give(state, 0, '微针科技', { growth: 2 });
    give(state, 0, '青柠电子厂');
    growStep(state, 0, needle);
    expect(state.players[0].hand).toHaveLength(2);
  });

  it('asks where 技术转让 puts its efficiency marker', () => {
    const start = scenario();
    give(start, 0, '极光电池', { growth: 3 });
    give(start, 0, '北原石油');
    const asked = step(start, { kind: 'accelerate', cardId: id('极光电池') });
    expect(asked.pending[0]).toMatchObject({ kind: 'spinout', playerIndex: 0 });
    expect(() => step(asked, { kind: 'spinout', cardId: id('极光电池') })).toThrow('another');
    const state = step(asked, { kind: 'spinout', cardId: id('北原石油') });
    expect(state.players[0].holdings[1].efficiency).toBe(1);
    expect(state.pending).toEqual([]);
  });

  it('walks every other young company a cell when 交叉销售 matures', () => {
    const state = scenario();
    const robot = give(state, 0, '云雀机器人', { growth: 2 });
    give(state, 0, '磐石软件');
    const cloud = give(state, 0, '极点云');
    const capped = give(state, 0, '蜂巢数据', { stepsThisYear: 2 });
    growStep(state, 0, robot);
    expect(stageOf(robot)).toBe('M');
    expect(cloud.growth).toBe(1);
    expect(capped.growth).toBe(0);
  });

  it('drops risk by 2 at the first upgrade for 生存概率', () => {
    const state = scenario();
    const gene = give(state, 0, '启明基因', { growth: 2 });
    give(state, 0, '江南银行');
    give(state, 0, '磐石软件');
    expect(riskOf(state.players[0], gene)).toBe(4);
    growStep(state, 0, gene);
    expect(riskOf(state.players[0], gene)).toBe(2);
  });

  it('pays 3 a cell for 加盟', () => {
    const state = scenario();
    const antler = give(state, 0, '鹿角运动');
    give(state, 0, '青柠电子厂');
    give(state, 0, '磐石软件');
    growStep(state, 0, antler);
    expect(state.players[0].cash).toBe(103);
  });

  it('gives 潜在市场 one more cell once it is mature', () => {
    const state = scenario();
    const bubble = give(state, 0, '气泡星球', { growth: 4 });
    expect(trackLength(state.players[0], bubble)).toBe(4);
    give(state, 0, '磐石软件');
    expect(trackLength(state.players[0], bubble)).toBe(5);
    const before = cashFlowOf(state.players[0], bubble);
    growStep(state, 0, bubble);
    expect(cashFlowOf(state.players[0], bubble)).toBe(before + 4);
    expect(stepBlock(state.players[0], bubble)).toBe('full');
  });

  it('walks two cells a year at most', () => {
    const state = scenario();
    const star = give(state, 0, '星图软件', { stepsThisYear: 2 });
    expect(stepBlock(state.players[0], star)).toBe('cap');
  });
});

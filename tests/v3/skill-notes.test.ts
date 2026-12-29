import { readFileSync } from 'node:fs';
import notes from '#docs/v3-skill-notes.json';
import { companyNamed, driverSpecOf } from '#src/v3/cards';
import { COMPANIES } from '#src/v3/data/companies';
import { MACROS } from '#src/v3/data/macros';
import type { Action } from '#src/v3/game';
import { legalOptions } from '#src/v3/options';
import {
  cashFlowOf,
  debtProceeds,
  debtRoom,
  driverCost,
  equityProceeds,
  interestDue,
  interestPerMarker,
  liquidationValue,
  purchasePrice,
  reinvestCost,
  riskOf,
  salePrice,
  scoreOf,
  skillIncome,
  stageOf,
  terminalValue,
  traitIncome,
  yearIncome,
} from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import type { Holding, SkillId } from '#src/v3/types';
import {
  dealCompany,
  dealDriver,
  give,
  id,
  play,
  scenario,
  setMacro,
  settle,
  showInMarket,
  step,
} from '#tests/v3/scenario';

/**
 * Checks the worked examples of docs/v3-skill-notes.json against the engine: each number the
 * engine comes to has to stand in the example of that skill.
 */
const nameOfSkill = (skill: SkillId): string => {
  const card = COMPANIES.find(company => company.skill === skill);
  if (!card) throw new Error(`No card has ${skill}`);
  return card.name;
};

/**
 * Gives the first player the company with this skill, all its needs bought from outside: the
 * examples count with the printed cash flow, without the +2 of a need supplied by yourself.
 */
function own(
  state: GameState,
  skill: SkillId,
  changes: Partial<Holding> = {}
): Holding {
  const name = nameOfSkill(skill);
  const orders = Object.fromEntries(
    companyNamed(name).needs.map(need => [need, { supplier: 1, cardId: 'none' }])
  );
  return give(state, 0, name, { orders, ...changes });
}

function says(skill: SkillId, ...numbers: number[]): void {
  const found = notes[skill].example.match(/\d+/g) ?? [];
  for (const value of numbers) expect(found).toContain(String(Math.abs(value)));
}

const act = (state: GameState, ...actions: Action[]): GameState =>
  play(state, ...actions);
const gained = (before: GameState, after: GameState, player = 0): number =>
  after.players[player].cash - before.players[player].cash;

/** What the company pays this year without its industry trait, which no example counts. */
const paysOut = (state: GameState, holding: Holding): number =>
  yearIncome(state, 0, holding) - traitIncome(state, 0, holding);

/** The two cells of a growth company, or all cells of a startup, walked. */
const grown = (skill: SkillId): Partial<Holding> => {
  const { steps1, steps2 } = companyNamed(nameOfSkill(skill));
  return { growth: steps1 + steps2 };
};

describe('skill notes: what is written about re-investment', () => {
  const costs: [SkillId, before: number, after: number, set: (s: GameState) => void][] = [
    ['round', 13, 0, s => (s.players[0].issuedEquityThisYear = true)],
    ['blitz', 15, 0, s => setMacro(s, 'bull')],
    ['heat', 9, 0, s => (s.multiples.C = 9)],
  ];
  it.each(costs)('%s waives it in the year the example names', row => {
    const [skill, before, after, set] = row as unknown as (typeof costs)[number];
    const state = scenario(2);
    const holding = own(state, skill);
    expect(reinvestCost(state, state.players[0], holding)).toBe(before);
    set(state);
    expect(reinvestCost(state, state.players[0], holding)).toBe(after);
    says(skill, before);
  });

  it('angel, network and subsidy depend on the cell', () => {
    const state = scenario(2);
    const cost = (skill: SkillId, growth: number): number =>
      reinvestCost(state, state.players[0], own(state, skill, { growth }));
    expect([cost('angel', 0), cost('angel', 1)]).toEqual([0, 12]);
    says('angel', 12);
    expect([0, 1, 2, 3].map(cell => cost('network', cell))).toEqual([13, 13, 13, 0]);
    says('network', 13);
    expect([0, 1, 2, 3].map(cell => cost('subsidy', cell))).toEqual([10, 10, 10, 14]);
    says('subsidy', 10, 14, 12);
  });

  it('supplier takes 2 off each cell of a company it supplies', () => {
    const state = scenario(2);
    const pay = give(state, 0, '光年支付');
    expect(reinvestCost(state, state.players[0], pay)).toBe(13);
    own(state, 'supplier');
    expect(reinvestCost(state, state.players[0], pay)).toBe(11);
    says('supplier', 13, 11, 2 * companyNamed('光年支付').gains.length - 4);
  });

  it('burn pays twice in a normal year and reaches the third cell in the second', () => {
    const start = scenario(2, 300);
    own(start, 'burn');
    const pay: Action = { kind: 'reinvest', cardId: id('量子芽') };
    const first = settle(start);
    const twice = act(first, pay, pay);
    expect(gained(first, twice)).toBe(-28);
    says('burn', 14, 28);
    const next = act(twice, { kind: 'finishReinvest' });
    setMacro(next, 'calm');
    const [holding] = act(settle(next, 4), pay).players[0].holdings;
    expect([holding.growth, stageOf(holding)]).toEqual([3, 'G']);
  });

  it('spill takes 4 off one payment, and franchise hands 3 back', () => {
    const start = scenario(2, 300);
    own(start, 'spill');
    give(start, 0, '极光电池');
    const open = settle(start);
    const paid = act(open, { kind: 'reinvest', cardId: id('极光电池'), spill: true });
    expect(gained(open, paid)).toBe(-10);
    says('spill', 14, 10);
    const other = scenario(2, 300);
    own(other, 'franchise');
    const asked = settle(other);
    const walked = act(asked, { kind: 'reinvest', cardId: id('鹿角运动') });
    expect(gained(asked, walked)).toBe(-4);
    says('franchise', 7, 3, 4, 6);
  });

  it('lean gives back what the company cost in a year without a payment', () => {
    const start = scenario(2, 0);
    own(start, 'lean', { orders: {} });
    give(start, 0, '老街影楼');
    const cash = (state: GameState): number =>
      act(settle(state), { kind: 'finishReinvest' }).players[0].cash;
    // Needs nobody supplies: the skill is off and the 2 is paid.
    const without = settle(structuredClone(start)).players[0].cash;
    start.players[0].holdings[0].orders = { parts: { supplier: 1, cardId: 'none' } };
    expect(cash(start) + 4 - without).toBe(2);
    says('lean', 2);
  });
});

describe('skill notes: what is written about upgrades', () => {
  /** Walks the cell that upgrades the company. */
  function upgrade(skill: SkillId, growth: number, others: string[] = []): GameState {
    const state = scenario(2, 300);
    own(state, skill, { growth });
    others.forEach(name => give(state, 0, name));
    const [{ cardId }] = state.players[0].holdings;
    return act(state, { kind: 'accelerate', cardId });
  }

  it('rerate, oplev, ip and spinout act at each of the two upgrades', () => {
    for (const cell of [1, 3]) expect(upgrade('rerate', cell).multiples.T).toBe(11);
    says('rerate', 9, 11);
    for (const cell of [1, 2])
      expect(upgrade('oplev', cell).players[0].holdings[0].efficiency).toBe(1);
    says('oplev', 2, 4, driverSpecOf('margin').cost, driverSpecOf('scale').cost);
    for (const cell of [2, 3]) expect(upgrade('ip', cell).players[0].hand.length).toBe(2);
    says('ip', 4);
    for (const cell of [3, 5])
      expect(upgrade('spinout', cell, ['同仁医院']).pending[0].kind).toBe('spinout');
    says('spinout', 2, driverSpecOf('margin').cost, driverSpecOf('scale').cost);
  });

  it('cross walks a cell with every other growing company', () => {
    const state = upgrade('cross', 2, ['轻骑电动', '驰远汽车']);
    expect(state.players[0].holdings.map(({ growth }) => growth)).toEqual([3, 1, 1]);
    says('cross', 7, 9, 16);
    // Two cells walked this year, the track full, and an upgrade cell with a need missing.
    const stuck: Partial<Holding>[] = [{ stepsThisYear: 2 }, { growth: 2 }, { growth: 1 }];
    for (const changes of stuck) {
      const table = scenario(2, 300);
      own(table, 'cross', { growth: 2 });
      give(table, 0, '驰远汽车', changes);
      const next = act(table, { kind: 'accelerate', cardId: id('云雀机器人') });
      expect(next.players[0].holdings[1].growth).toBe(changes.growth ?? 0);
    }
  });

  it('survival drops the risk by 2, then by 1', () => {
    const state = scenario(2);
    const [{ steps1, steps2 }, seat] = [companyNamed('启明基因'), state.players[0]];
    const risks = [0, steps1, steps1 + steps2].map(growth =>
      riskOf(seat, own(state, 'survival', { growth }))
    );
    expect(risks).toEqual([4, 2, 1]);
    says('survival', 6, 8, 9);
  });

  it('tam has a fifth cell, and pivot counts its need as supplied', () => {
    const state = scenario(2);
    const flow = (growth: number): number =>
      cashFlowOf(state.players[0], own(state, 'tam', { growth }));
    expect([flow(4), flow(5)]).toEqual([15, 19]);
    says('tam', 15, 19, reinvestCost(state, state.players[0], own(state, 'tam')));
    const other = scenario(2);
    const drone = give(other, 0, '飞梭无人机');
    expect(cashFlowOf(other.players[0], drone)).toBe(-5);
    give(other, 0, '同仁医院');
    expect(cashFlowOf(other.players[0], drone)).toBe(-3);
    says('pivot', 2);
  });
});

describe('skill notes: what is written about prices', () => {
  const price = (state: GameState, name: string): number =>
    purchasePrice(state, state.players[0], companyNamed(name));

  it('incubator, distress, lowbeta and deep change the purchase price', () => {
    const state = scenario(2);
    expect(price(state, '极光电池')).toBe(28);
    expect(price(state, '霓虹影院')).toBe(28);
    own(state, 'incubator');
    own(state, 'distress');
    expect(price(state, '极光电池')).toBe(22);
    expect(price(state, '霓虹影院')).toBe(22);
    says('incubator', 28, 22);
    says('distress', 28, 22);
    state.multiples.H = 11;
    expect(price(state, '安和诊断')).toBe(54);
    const other = scenario(2);
    other.multiples.R = 9;
    expect(price(other, '黑石煤业')).toBe(15);
    says('deep', 15, 45);
  });

  const sales: [SkillId, at: number | null, price: number, growth: number][] = [
    ['story', null, 81, 0],
    ['target', null, 55, 0],
    ['lowbeta', 7, 54, 0],
    ['sotp', null, 62, 0],
    ['consol', null, 55, 0],
    ['carveout', null, 60, 0],
  ];
  it.each(sales)('%s sells for what the example says', row => {
    const [skill, at, expected, growth] = row as unknown as (typeof sales)[number];
    const state = scenario(2);
    const holding = own(state, skill, { growth });
    if (at) state.multiples[companyNamed(nameOfSkill(skill)).industry] = at;
    expect(salePrice(state, state.players[0], holding)).toBe(expected);
    says(skill, expected);
  });

  it('sotp and premium add the same whatever the sale price is', () => {
    /** What the skill adds: the same sale with its needs supplied and not. */
    const added = (skill: SkillId, changes: Partial<Holding>): number => {
      const state = scenario(2);
      const sale = (orders: Holding['orders']): number =>
        salePrice(state, state.players[0], own(state, skill, { ...changes, orders }));
      const bought = own(state, skill).orders;
      return sale(bought) - sale({});
    };
    for (const efficiency of [0, 3]) {
      expect(added('sotp', { efficiency })).toBe(8);
      expect(added('premium', { efficiency, growth: 2 })).toBe(8);
      expect(added('premium', { efficiency, growth: 3 })).toBe(12);
    }
    says('premium', 8, 12);
  });

  it('licenseOut counts the other 医药 companies', () => {
    const state = scenario(2);
    const holding = own(state, 'licenseOut');
    give(state, 0, '同仁医院');
    give(state, 0, '百草堂');
    expect(salePrice(state, state.players[0], holding)).toBe(62);
    says('licenseOut', 54, 8, 62);
  });

  it('story is gone once the company is mature', () => {
    const state = scenario(2);
    const holding = own(state, 'story', grown('story'));
    const base = salePrice(state, state.players[0], holding) / state.multiples.T;
    expect(base).toBe(cashFlowOf(state.players[0], holding));
  });

  it('consol leaves the multiple where it is, launch and analyst move it', () => {
    const state = scenario(2);
    own(state, 'consol');
    expect(act(state, { kind: 'sell', cardId: id('立方代工') }).multiples.I).toBe(7);
    const next = scenario(2);
    own(next, 'launch');
    const launched = act(next, { kind: 'useSkill', cardId: id('恒星硬件') });
    expect([launched.multiples.I, gained(next, launched)]).toEqual([9, 4]);
    says('launch', 7, 9, 4);
    const third = scenario(2);
    own(third, 'analyst');
    const moved = act(third, {
      kind: 'useSkill',
      cardId: id('星图软件'),
      industry: 'C',
      up: false,
    });
    const card = COMPANIES.find(c => c.industry === 'C' && c.priceBase === 7);
    const prices = [third, moved].map(s =>
      card ? purchasePrice(s, s.players[0], card) : 0
    );
    expect(prices).toEqual([49, 35]);
    says('analyst', ...prices);
  });

  it('liquidity may be sold in the year it was bought', () => {
    const state = scenario(2);
    own(state, 'liquidity', { isNew: true });
    expect(act(state, { kind: 'sell', cardId: id('蓝湾风电') }).players[0].exits).toBe(1);
    const other = scenario(2);
    own(other, 'carveout', { isNew: true });
    expect(() => act(other, { kind: 'sell', cardId: id('青山铜业') })).toThrow();
  });
});

describe('skill notes: what is written about liquidation', () => {
  const values: [SkillId, value: number, changes: Partial<Holding>][] = [
    ['shell', 14, {}],
    ['realty', 24, { impairment: 3 }],
    ['breakup', 9, {}],
    ['replace', 18, { pricePaid: 18 }],
    ['hidden', 24, { age: 1 }],
    ['hidden', 12, { age: 0 }],
  ];
  it.each(values)('%s is worth what the example says', row => {
    const [skill, value, changes] = row as unknown as (typeof values)[number];
    const state = scenario(2);
    const holding = own(state, skill, changes);
    expect(liquidationValue(state.players[0], holding)).toBe(value);
    says(skill, value);
  });

  it('shell and exitOpt leave another purchase or exit open', () => {
    const state = scenario(2);
    own(state, 'shell');
    dealCompany(state, 0, '同仁医院');
    const sold = act(state, { kind: 'liquidate', cardId: id('白桦林场') });
    expect(gained(state, sold)).toBe(14);
    const bought = act(sold, { kind: 'acquire', cardId: id('同仁医院') });
    expect(bought.players[0].usedSlots.includes('acquire')).toBe(false);
    const other = scenario(2);
    own(other, 'exitOpt');
    const out = act(other, { kind: 'useSkill', cardId: id('老矿钢铁') });
    expect(gained(other, out)).toBe(16);
    expect(out.players[0].usedSlots.includes('exit')).toBe(false);
    says('exitOpt', 10, 16);
  });

  it('breakup and carveout draw two cards; salvage pays 5', () => {
    const state = scenario(2);
    own(state, 'breakup');
    const out = act(state, { kind: 'liquidate', cardId: id('青柠电子厂') });
    expect(out.players[0].hand.length).toBe(2);
    const other = scenario(2);
    own(other, 'carveout');
    own(other, 'salvage');
    const sold = act(other, { kind: 'sell', cardId: id('青山铜业') });
    expect(gained(other, sold)).toBe(60 + 5);
    expect(sold.players[0].hand.length).toBe(2);
    says('salvage', 49, 54);
  });
});

describe('skill notes: what is written about active skills', () => {
  const cash: [SkillId, gain: number, set?: (s: GameState) => void][] = [
    ['liqdiv', 10],
    ['turn', -12],
    ['slb', 12],
    ['securitize', 11],
    ['pledge', 7],
    ['pledge', 11, s => (s.multiples.F = 11)],
    ['wc', 10, s => ['同仁医院', '回春堂药厂', '巨石搜索', '北原石油'].forEach(n => give(s, 0, n))],
  ];
  it.each(cash)('%s moves the cash the example says', row => {
    const [skill, gain, set] = row as unknown as (typeof cash)[number];
    const state = scenario(2);
    const { cardId } = own(state, skill);
    set?.(state);
    const after = act(state, { kind: 'useSkill', cardId });
    expect(gained(state, after)).toBe(gain);
    if (skill !== 'turn') says(skill, gain);
    else expect(notes.turn.card.includes(`付 ${-gain} 现金`)).toBe(true);
    const [holding] = after.players[0].holdings;
    const [seat, flow] = [after.players[0], cashFlowOf(after.players[0], holding)];
    if (skill === 'liqdiv') expect(flow).toBe(8);
    if (skill === 'slb') expect(flow).toBe(5);
    if (skill === 'turn') expect(terminalValue(after, seat, holding).value).toBe(84);
    if (skill === 'securitize')
      expect(terminalValue(after, seat, holding).value).toBe(0);
  });

  it('turn scores the liquidation value without it', () => {
    const state = scenario(2);
    const holding = own(state, 'turn');
    expect(terminalValue(state, state.players[0], holding).value).toBe(8);
    says('turn', 8, 84);
  });

  it('mgmt and buyback raise the terminal value of a company with a cash flow of 10', () => {
    const state = scenario(2);
    own(state, 'mgmt');
    const heavy = own(state, 'util', { debt: 1 });
    const value = (s: GameState, holding: Holding): number =>
      terminalValue(s, s.players[0], holding).value;
    expect([cashFlowOf(state.players[0], heavy), value(state, heavy)]).toEqual([10, 80]);
    const after = act(state, {
      kind: 'useSkill',
      cardId: id('谷雨食品'),
      target: heavy.cardId,
    });
    const [, moved] = after.players[0].holdings;
    expect([value(after, moved), gained(state, after)]).toEqual([108, -14]);
    expect(cashFlowOf(after.players[0], moved)).toBe(12);
    expect(riskOf(after.players[0], moved)).toBe(1);
    says('mgmt', 80, 12, 108);
    expect(notes.mgmt.card.includes('付 14 现金')).toBe(true);
    const rate = (s: GameState, holding: Holding): number =>
      interestPerMarker(s, s.players[0], holding);
    expect(rate(state, heavy) - rate(after, moved)).toBe(1);
    const other = scenario(2);
    own(other, 'buyback');
    const bank = own(other, 'license', { diluted: true });
    expect(value(other, bank)).toBe(60);
    const bought = act(other, {
      kind: 'useSkill',
      cardId: id('四方包装'),
      target: bank.cardId,
    });
    expect(value(bought, bought.players[0].holdings[1])).toBe(90);
    expect(gained(other, bought)).toBe(-15);
    says('buyback', 60, 90);
  });
});

describe('skill notes: what is written about the yearly cash', () => {
  const young = (s: GameState): void =>
    ['极光电池', '轻骑电动'].forEach(name => give(s, 0, name));
  const debt = (s: GameState): Holding =>
    give(s, 0, '江南银行', { debt: 2 });
  const years: [SkillId, more: number, set?: (s: GameState) => void][] = [
    ['patent', 4, young],
    ['inelastic', 4, s => setMacro(s, 'hike')],
    ['inelastic', 0],
    ['cyc', 4, s => (s.multiples.T = 11)],
    ['cyc', -4, s => (s.multiples.T = 7)],
    ['cyc', 0],
    ['util', 4, s => ['蜂巢数据', '脉搏手环'].forEach(n => give(s, 0, n))],
    ['contrarian', 6, s => (s.multiples.F = 5)],
    ['contrarian', 0],
    ['contrarian', 0, s => (s.multiples.F = 9)],
    ['finlev', 4, debt],
    ['finlev', 4, s => (debt(s).debt = 3)],
    ['haven', 4, s => Object.assign(s.multiples, { T: 7, C: 5 })],
    ['yield', 3],
    ['yield', 0, s => (s.players[0].acquiredThisYear = true)],
  ];
  it.each(years)('%s pays more or less by what the example says', row => {
    const [skill, more, set] = row as unknown as (typeof years)[number];
    const state = scenario(2);
    const holding = own(state, skill);
    set?.(state);
    expect(skillIncome(state, state.players[0], holding)).toBe(more);
    if (more !== 0) says(skill, more);
  });

  it('defensive loses nothing to the cards that cut 消费, and gets 3 with each', () => {
    const cards = MACROS.filter(({ id: macro }) => {
      const state = scenario(2);
      setMacro(state, macro);
      const holding = own(state, 'defensive', { orders: {} });
      return paysOut(state, holding) < cashFlowOf(state.players[0], holding);
    });
    expect(cards.map(card => card.id)).toEqual(['downtrade', 'pandemic']);
    for (const card of cards) {
      const state = scenario(2);
      setMacro(state, card.id);
      const holding = own(state, 'defensive');
      expect(paysOut(state, holding) - cashFlowOf(state.players[0], holding)).toBe(3);
    }
    says('defensive', 2, 3);
  });

  it('moat spares the weakest 科技 company the 2', () => {
    const state = scenario(2);
    const weak = give(state, 0, '北辰游戏', { impairment: 3 });
    give(state, 1, '磐石软件');
    expect(traitIncome(state, 0, weak)).toBe(-2);
    own(state, 'moat');
    expect(traitIncome(state, 0, weak)).toBe(0);
    says('moat', 2);
  });

  it('harvest and longtail decline as written', () => {
    const run = (skill: SkillId): { flows: number[]; cash: number[] } => {
      let state = scenario(2, 0);
      own(state, skill, { age: 0 });
      const [flows, cash]: number[][] = [[], []];
      for (let year = 0; year < 4; year++) {
        const before = state.players[0].cash;
        setMacro(state, 'calm');
        const paid = paysOut(state, state.players[0].holdings[0]);
        const trait = traitIncome(state, 0, state.players[0].holdings[0]);
        // Always a second year: later ones stop to ask for a philosophy tile.
        state = settle(state);
        const interest = Math.floor(before / 20);
        cash.push(state.players[0].cash - before - paid - trait - interest);
        flows.push(cashFlowOf(state.players[0], state.players[0].holdings[0]));
      }
      return { flows, cash };
    };
    expect(run('harvest')).toEqual({ flows: [3, 1, 0, 0], cash: [4, 4, 4, 0] });
    says('harvest', 3, 1, 0, 12);
    // The third settlement also gives this 消费 company its brand marker, worth 2.
    expect(run('longtail').flows).toEqual([7, 5, 7, 5]);
    says('longtail', 9, 7, 5, 4);
    const state = scenario(2);
    own(state, 'longtail', { impairment: 2 });
    expect(settle(state).players[0].holdings[0].impairment).toBe(2);
  });

  it('float adds 3 to the interest and rating takes 3 off what is owed', () => {
    const state = scenario(2, 60);
    const holding = own(state, 'float');
    const income = yearIncome(state, 0, holding);
    expect(gained(state, settle(state)) - income).toBe(6);
    says('float', 60, 3, 6);
    const other = scenario(2);
    debt(other);
    expect(interestDue(other, other.players[0])).toBe(4);
    own(other, 'rating');
    expect(interestDue(other, other.players[0])).toBe(1);
    says('rating', 4, 1);
  });

  it('relval reads the multiple of its industry at the end', () => {
    const state = scenario(2);
    const holding = own(state, 'relval', { ...grown('relval'), efficiency: 1 });
    const seat = state.players[0];
    expect([cashFlowOf(seat, holding), riskOf(seat, holding)]).toEqual([10, 1]);
    expect(terminalValue(state, seat, holding).value).toBe(90);
    state.multiples.T = 13;
    expect(terminalValue(state, seat, holding).value).toBe(130);
    says('relval', 1, 9, 13, 10, 90, 130);
  });
});

describe('skill notes: what is written about financing and the other players', () => {
  it('collateral, roadshow, license and costLead', () => {
    const state = scenario(2);
    const [seat] = state.players;
    const bank = own(state, 'license');
    expect(debtRoom(state, seat, bank)).toBe(3);
    bank.debt = 3;
    expect(interestDue(state, seat)).toBe(6);
    says('license', 60, 6);
    expect(debtProceeds(state, seat)).toBe(20);
    own(state, 'collateral');
    expect(debtProceeds(state, seat)).toBe(28);
    says('collateral', 20, 28);
    const bike = own(state, 'premium');
    expect(equityProceeds(state, seat, bike)).toBe(21);
    own(state, 'roadshow');
    expect(equityProceeds(state, seat, bike)).toBe(25);
    says('roadshow', 21, 25);
    own(state, 'costLead');
    expect([driverCost(seat, 10), driverCost(seat, 8), driverCost(seat, 0)]).toEqual([8, 6, 0]);
    says('costLead', 10, 8, 6);
  });

  it('sector, underwrite and take pay 3 when another player acts', () => {
    const watched = (skill: SkillId, prepare: (s: GameState) => Action): number => {
      const state = scenario(2);
      own(state, skill);
      const action = prepare(state);
      const other = act(state, { kind: 'pass', slot: 'research' }, { kind: 'endTurn' });
      return gained(other, step(other, action));
    };
    const cardId = id('同仁医院');
    expect(
      watched('sector', s => {
        dealCompany(s, 1, '谷雨食品');
        return { kind: 'acquire', cardId: id('谷雨食品') };
      })
    ).toBe(3);
    const holds = (kind: 'issueDebt' | 'issueEquity' | 'sell' | 'liquidate') =>
      (s: GameState): Action => {
        give(s, 1, '同仁医院');
        return { kind, cardId };
      };
    expect(watched('underwrite', holds('issueDebt'))).toBe(3);
    expect(watched('underwrite', holds('issueEquity'))).toBe(3);
    expect(watched('take', holds('sell'))).toBe(3);
    expect(watched('take', holds('liquidate'))).toBe(0);
    says('sector', 2, 6);
    says('underwrite', 3, 9);
    says('take', 2, 6);
  });

  it('sector does not count a hostile takeover', () => {
    const state = scenario(2);
    own(state, 'sector');
    give(state, 0, '霓虹影院');
    state.multiples.C = 5;
    dealDriver(state, 1, 'raid');
    const offer = 4 * 9;
    const target = { owner: 0, cardId: id('霓虹影院'), offer };
    const after = act(
      state,
      { kind: 'pass', slot: 'research' },
      { kind: 'endTurn' },
      { kind: 'hostile', ...target },
      { kind: 'takeover', accept: true }
    );
    expect(after.players[1].holdings.length).toBe(1);
    expect(gained(state, after)).toBe(offer);
  });

  it('research draws four and keeps three', () => {
    const state = scenario(2);
    own(state, 'research');
    showInMarket(state, 0, '同仁医院');
    const [decision] = act(state, { kind: 'researchDeck' }).pending;
    expect(decision).toMatchObject({ kind: 'keep', keep: 3 });
    expect(decision.kind === 'keep' && decision.options.length).toBe(4);
    says('research', 3, 2, 4);
  });
});

describe('skill notes: limits, and what an ordinary company does', () => {
  it('earlyrev adds 2 for each need its own companies supply', () => {
    const state = scenario(2);
    const pay = give(state, 0, '光年支付');
    const [seat] = state.players;
    expect(cashFlowOf(seat, pay)).toBe(-5);
    // 星图软件 supplies the data only: the skill works before the needs are complete.
    give(state, 0, '星图软件');
    expect(cashFlowOf(seat, pay)).toBe(-1);
    give(state, 0, '磐石软件');
    expect(cashFlowOf(seat, pay)).toBe(3);
    says('earlyrev', 5, 2, 3);
  });

  it('supplier never takes a cell below 1', () => {
    const state = scenario(2);
    const pay = give(state, 0, '光年支付');
    own(state, 'supplier');
    state.taxCredit = true;
    state.players[0].sides.push('G');
    expect(reinvestCost(state, state.players[0], pay)).toBe(5);
    const cheap = give(state, 0, '驰远汽车');
    // 8, less 4 as 成长派, 2 for the tax credit and 2 for its supplier.
    expect(reinvestCost(state, state.players[0], cheap)).toBe(1);
  });

  it('incubator and distress stop at half the list price', () => {
    const state = scenario(2);
    Object.assign(state.multiples, { I: 3, C: 3 });
    own(state, 'incubator');
    own(state, 'distress');
    const price = (name: string): number =>
      purchasePrice(state, state.players[0], companyNamed(name));
    expect([price('极光电池'), price('霓虹影院')]).toEqual([6, 6]);
    // Full price 12 in both, so 6 off is exactly the floor; with 价值派 it goes no lower.
    state.players[0].sides.push('V');
    expect(price('霓虹影院')).toBe(6);
  });

  it('patent, util and haven give 4 at most', () => {
    const state = scenario(2);
    const patent = own(state, 'patent');
    ['极光电池', '轻骑电动', '驰远汽车'].forEach(name => give(state, 0, name));
    const util = own(state, 'util');
    ['蜂巢数据', '脉搏手环', '立方代工'].forEach(name => give(state, 0, name));
    const haven = own(state, 'haven');
    Object.assign(state.multiples, { T: 7, C: 5, I: 5 });
    for (const holding of [patent, util, haven])
      expect(skillIncome(state, state.players[0], holding)).toBe(4);
  });

  it('license holds 3 debt markers, others 2; each costs 20 at the end', () => {
    const state = scenario(2);
    const [seat] = state.players;
    expect(debtRoom(state, seat, own(state, 'license'))).toBe(3);
    const strong = own(state, 'util', { efficiency: 3 });
    expect(debtRoom(state, seat, strong)).toBe(2);
    const clear = scoreOf(state, 0).total;
    const interest = interestDue(state, seat);
    strong.debt = 1;
    expect(interestDue(state, seat) - interest).toBeGreaterThan(0);
    expect(clear - scoreOf(state, 0).total).toBe(20);
  });

  it('rating never pays out interest, costLead never pays out cost', () => {
    const state = scenario(2);
    give(state, 0, '江南银行', { debt: 1 });
    own(state, 'rating');
    expect(interestDue(state, state.players[0])).toBe(0);
  });

  it('an ordinary draw from the deck is three cards, two kept', () => {
    const [decision] = act(scenario(2), { kind: 'researchDeck' }).pending;
    expect(decision).toMatchObject({ kind: 'keep', keep: 2 });
    expect(decision.kind === 'keep' && decision.options.length).toBe(3);
  });

  it('the ordinary prices the examples compare with', () => {
    const state = scenario(2);
    const [seat] = state.players;
    /** The sale without the skill: its needs are missing. */
    const plain = (skill: SkillId): number =>
      salePrice(state, seat, own(state, skill, { orders: {} }));
    expect([plain('target'), plain('story'), plain('carveout')]).toEqual([45, 54, 56]);
    says('target', 45);
    says('story', 54);
    says('carveout', 56);
    const base = companyNamed(nameOfSkill('lowbeta')).priceBase;
    expect([base * 11, base * 7]).toEqual([66, 42]);
    says('lowbeta', 66, 42);
    const liquidated = own(state, 'replace', { pricePaid: 18, orders: {} });
    expect(liquidationValue(seat, { ...liquidated, pricePaid: 0 })).toBe(9);
    says('replace', 9);
  });

  it('a startup without survival is at risk 2 and ×8 after both upgrades', () => {
    const state = scenario(2);
    const ordinary = COMPANIES.filter(
      ({ stage, risk, skill }) => stage === 'S' && risk === 4 && skill !== 'survival'
    );
    expect(ordinary.length).toBeGreaterThan(0);
    for (const { name, steps1, steps2 } of ordinary) {
      const holding = give(state, 0, name, { growth: steps1 + steps2 });
      expect(riskOf(state.players[0], holding)).toBe(2);
      expect(terminalValue(state, state.players[0], holding).multiple).toBe(8);
    }
  });

  it('an ordinary company walks one cell a settlement', () => {
    const start = scenario(2, 300);
    give(start, 0, '极光电池');
    const pay: Action = { kind: 'reinvest', cardId: id('极光电池') };
    expect(() => act(settle(start), pay, pay)).toThrow();
    expect(companyNamed('量子芽').steps1).toBe(3);
  });

  it('once a year and once a game', () => {
    const active: SkillId[] = ['analyst', 'liqdiv', 'wc', 'launch', 'pledge', 'mgmt', 'buyback'];
    const once: SkillId[] = ['slb', 'securitize'];
    for (const skill of [...active, ...once]) {
      const state = scenario(2);
      const { cardId } = own(state, skill);
      const other = own(state, 'util', { diluted: true });
      const uses = (s: GameState): number =>
        legalOptions(s).filter(
          ({ action }) => action.kind === 'useSkill' && action.cardId === cardId
        ).length;
      expect(uses(state)).toBeGreaterThan(0);
      const [{ action }] = legalOptions(state).filter(
        option => option.action.kind === 'useSkill' && option.action.cardId === cardId
      );
      const after = act(state, action);
      // The target can still take it: 远航重工 stays at risk 2, and carries a marker.
      Object.assign(after.players[0].holdings[1], { riskMod: 0, diluted: true });
      expect(`${skill} ${uses(after)}`).toBe(`${skill} 0`);
      after.players[0].holdings[0].skillUsedThisYear = false;
      expect(uses(after) > 0).toBe(!once.includes(skill));
      expect(notes[skill].card.includes(once.includes(skill) ? '整局只能一次' : '每年一次')).toBe(true);
      expect(other.cardId).toBe(id('远航重工'));
    }
  });
});

describe('skill notes: every entry with a number', () => {
  it('is named in a check of this file', () => {
    const file = readFileSync('tests/v3/skill-notes.test.ts', 'utf8');
    const numbered = COMPANIES.map(({ skill }) => skill).filter(skill =>
      /\d/.test(notes[skill].card + notes[skill].example)
    );
    const unnamed = numbered.filter(skill => !file.includes(`'${skill}'`));
    expect(unnamed).toEqual([]);
    expect(numbered.length).toBe(71);
  });
});

describe('skill notes: numbers quoted from the card', () => {
  it('match the printed ones', () => {
    const quotes: [RegExp, (skill: SkillId) => number][] = [
      [/每格再投资 (\d+)/, skill => companyNamed(nameOfSkill(skill)).reinvest],
      [/清算价 (\d+)/, skill => companyNamed(nameOfSkill(skill)).liquidation],
      [/^定价基数 (\d+)/, skill => companyNamed(nameOfSkill(skill)).priceBase],
      [/^(?:牌面)?现金流 −(\d+)/, skill => -companyNamed(nameOfSkill(skill)).cashFlow],
      [/^现金流 (\d+)/, skill => companyNamed(nameOfSkill(skill)).cashFlow],
    ];
    /** Examples about another company's card, checked above. */
    const elsewhere = ['supplier', 'spill', 'incubator', 'distress', 'cross'];
    for (const { skill } of COMPANIES)
      for (const [pattern, printed] of quotes) {
        const said = pattern.exec(notes[skill].example)?.[1];
        if (said && !elsewhere.includes(skill))
          expect(`${skill} ${said}`).toBe(`${skill} ${printed(skill)}`);
      }
  });
});

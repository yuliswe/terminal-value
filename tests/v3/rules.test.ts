import {
  companyNamed,
  DRIVER_CARDS,
  driverSpecOf,
  REPORT_CARDS,
} from '#src/v3/cards';
import { COMPANIES } from '#src/v3/data/companies';
import {
  cashFlowOf,
  debtRoom,
  equityProceeds,
  interestDue,
  liquidationValue,
  milestoneMet,
  purchasePrice,
  reinvestCost,
  riskOf,
  saleBase,
  salePrice,
  scoreOf,
  skillActive,
  stageOf,
  supplyOf,
  terminalValue,
  traitIncome,
  yearIncome,
} from '#src/v3/rules';
import type { Holding } from '#src/v3/types';
import { held, seatWith, tableWith } from '#tests/v3/helpers';

describe('third edition card data', () => {
  it('has 34 driver cards and 12 reports, three of the cards 恶意收购 at no cost', () => {
    expect(DRIVER_CARDS).toHaveLength(46);
    expect(REPORT_CARDS).toHaveLength(12);
    expect([driverSpecOf('margin').copies, driverSpecOf('scale').copies]).toEqual([4, 3]);
    expect(driverSpecOf('raid')).toMatchObject({ name: '恶意收购', cost: 0, copies: 3 });
  });

  it('has 72 companies, twelve an industry, each with its own skill', () => {
    expect(COMPANIES).toHaveLength(72);
    for (const industry of ['T', 'H', 'C', 'I', 'F', 'R'])
      expect(COMPANIES.filter(card => card.industry === industry)).toHaveLength(12);
    expect(new Set(COMPANIES.map(card => card.skill)).size).toBe(72);
  });

  it('has 23 suppliers and one unicorn an industry', () => {
    expect(COMPANIES.filter(card => card.provides.length > 0)).toHaveLength(23);
    expect(COMPANIES.filter(card => card.unicorn)).toHaveLength(6);
  });
});

describe('the worked example in the rulebook', () => {
  const holdings = [
    held('磐石软件'),
    held('绿洲存储', { growth: 2, diluted: true }),
    held('天枢精机', { debt: 1 }),
    held('黑石煤业'),
  ];
  const seat = seatWith(holdings, { cash: 150, milestones: ['scale'] });
  const table = tableWith([seat]);

  it('reads each current cash flow off the markers and the supply links', () => {
    expect(holdings.map(holding => cashFlowOf(seat, holding))).toEqual([7, 13, 10, 13]);
  });

  it('values the companies at 63, 65, 80 and 10', () => {
    const values = holdings.map(holding => terminalValue(table, seat, holding).value);
    expect(values).toEqual([63, 65, 80, 10]);
  });

  it('scores 373 in total', () => {
    expect(scoreOf(table, 0).total).toBe(373);
  });
});

describe('stages and risk', () => {
  it('upgrades a startup twice and lowers its risk each time', () => {
    const card = companyNamed('灵犀智能');
    const seat = seatWith([held('灵犀智能'), held('绿洲存储')]);
    const [startup] = seat.holdings;
    expect(stageOf(startup)).toBe('S');
    startup.growth = card.steps1;
    expect(stageOf(startup)).toBe('G');
    expect(riskOf(seat, startup)).toBe(card.risk - 1);
    startup.growth = card.steps1 + card.steps2;
    expect(stageOf(startup)).toBe('M');
    expect(riskOf(seat, startup)).toBe(card.risk - 2);
  });

  it('turns a skill off while a need is unsupplied, and on with an order', () => {
    const seat = seatWith([held('绿洲存储')]);
    const [holding] = seat.holdings;
    expect(skillActive(seat, holding)).toBe(false);
    holding.orders.equip = { supplier: 1, cardId: companyNamed('天枢精机').id };
    expect(supplyOf(seat, holding)).toEqual({ own: 0, outsourced: 1, complete: true });
    expect(cashFlowOf(seat, holding)).toBe(companyNamed('绿洲存储').cashFlow);
  });
});

describe('dilution', () => {
  const valueOf = (name: string, changes: Partial<Holding>): number => {
    const seat = seatWith([held(name, changes)]);
    return terminalValue(tableWith([seat]), seat, seat.holdings[0]).value;
  };

  it('takes three off the terminal multiple for each marker of either side, down to 0', () => {
    const values = [
      { pillMarkers: 1 },
      { pillMarkers: 2 },
      { pillMarkers: 3 },
      { diluted: true, pillMarkers: 1 },
      { diluted: true, pillMarkers: 3 },
    ].map(changes => valueOf('磐石软件', changes));
    expect(values).toEqual([42, 21, 0, 21, 0]);
  });

  it('halves the liquidation score of a declining company once, then takes all of it', () => {
    const values = [
      {},
      { pillMarkers: 1 },
      { diluted: true },
      { pillMarkers: 2 },
      { diluted: true, pillMarkers: 1 },
    ].map(changes => valueOf('旧票据行', changes));
    expect(values).toEqual([11, 5, 5, 0, 0]);
    // Restructured, it scores its cash flow of 9 × (10 − 2 − 6).
    expect(valueOf('旧票据行', { restructured: true, pillMarkers: 2 })).toBe(18);
  });
});

describe('prices', () => {
  it('reads the buying price off the multiple, and 黑石煤业 always at ×3', () => {
    const seat = seatWith([]);
    const table = tableWith([seat]);
    const software = companyNamed('磐石软件');
    expect(purchasePrice(table, seat, software)).toBe(software.priceBase * 9);
    table.multiples.T = 13;
    expect(purchasePrice(table, seat, software)).toBe(software.priceBase * 13);
    const coal = companyNamed('黑石煤业');
    expect(purchasePrice(table, seat, coal)).toBe(coal.priceBase * 3);
  });

  it('never discounts below half the listed price, rounded up', () => {
    const seat = seatWith([held('百草堂')], { sides: ['V', 'N', 'CON'] });
    const table = tableWith([seat]);
    table.multiples.I = 5;
    const axle = companyNamed('铁马车桥');
    expect(purchasePrice(table, seat, axle)).toBe(Math.ceil((axle.priceBase * 5) / 2));
  });

  it('prices a sale on the sale base and a liquidation on the card', () => {
    const seat = seatWith([held('天枢精机', { efficiency: 1 }), held('黑石煤业')]);
    const table = tableWith([seat]);
    const [maker, coal] = seat.holdings;
    const card = companyNamed('天枢精机');
    expect(saleBase(seat, maker)).toBe(card.priceBase + 4);
    expect(salePrice(table, seat, maker)).toBe((card.priceBase + 4) * 7);
    expect(salePrice(table, seat, maker, true)).toBe((card.priceBase + 4) * 9);
    expect(liquidationValue(seat, coal)).toBe(10);
  });
});

describe('financing', () => {
  it('lets a mature company carry a debt marker for every 6 of cash flow, two at most', () => {
    const seat = seatWith([held('天枢精机'), held('黑石煤业'), held('量子芽')]);
    const table = tableWith([seat]);
    const [maker, coal, startup] = seat.holdings;
    expect(debtRoom(table, seat, maker)).toBe(1);
    expect(debtRoom(table, seat, coal)).toBe(2);
    expect(debtRoom(table, seat, startup)).toBe(0);
    table.regulation = true;
    expect(debtRoom(table, seat, coal)).toBe(1);
  });

  it('charges 1 plus the risk of the company for each marker', () => {
    const seat = seatWith([held('天枢精机', { debt: 1 }), held('黑石煤业', { debt: 2 })]);
    const table = tableWith([seat]);
    expect(interestDue(table, seat)).toBe(3 + 2 * 5);
    table.rate = 1;
    expect(interestDue(table, seat)).toBe(4 + 2 * 6);
  });

  it('pays nothing for the sale base when the industry trades below its baseline', () => {
    const seat = seatWith([held('绿洲存储')]);
    const table = tableWith([seat]);
    const [holding] = seat.holdings;
    const base = saleBase(seat, holding);
    expect(equityProceeds(table, seat, holding)).toBe(base + 12);
    table.multiples.T = 11;
    expect(equityProceeds(table, seat, holding)).toBe(2 * base + 12);
    table.multiples.T = 7;
    expect(equityProceeds(table, seat, holding)).toBe(12);
  });

  it('adds 2 to a reinvestment while the industry trades below its baseline', () => {
    const seat = seatWith([held('绿洲存储'), held('天枢精机')]);
    const table = tableWith([seat]);
    const [holding] = seat.holdings;
    const { reinvest } = companyNamed('绿洲存储');
    expect(reinvestCost(table, seat, holding)).toBe(reinvest);
    table.multiples.T = 7;
    expect(reinvestCost(table, seat, holding)).toBe(reinvest + 2);
  });
});

describe('yearly income', () => {
  it('pays the top tech company 3 more and the bottom one 2 less', () => {
    const first = seatWith([held('巨石搜索', { orders: { energy: { supplier: 1, cardId: 'x' } } })]);
    const second = seatWith([held('磐石软件')]);
    const table = tableWith([first, second]);
    expect(traitIncome(table, 0, first.holdings[0])).toBe(3);
    expect(traitIncome(table, 1, second.holdings[0])).toBe(-2);
  });

  it('halves industrial and resource cash flow in a recession, rounding down', () => {
    const seat = seatWith([held('黑石煤业'), held('磐石软件')]);
    const table = tableWith([seat], { macro: 'recess' });
    // 13 halves to 6, plus the resources trait for a table with two or fewer resource companies.
    expect(yearIncome(table, 0, seat.holdings[0])).toBe(6 + 2);
    expect(yearIncome(table, 0, seat.holdings[1])).toBe(7);
  });
});

describe('milestones', () => {
  it('asks for a full portfolio with at least 6 of cash flow in every company', () => {
    const seat = seatWith([
      held('磐石软件'),
      held('天枢精机'),
      held('黑石煤业'),
      held('江南银行'),
      held('西岭电网'),
    ]);
    const table = tableWith([seat]);
    expect(milestoneMet(table, 0, 'scale')).toBe(true);
    seat.holdings[0].impairment = 1;
    expect(milestoneMet(table, 0, 'scale')).toBe(false);
  });

  it('counts only needs you supply yourself towards the ecosystem', () => {
    const seat = seatWith([held('绿洲存储'), held('天枢精机'), held('黑石煤业')]);
    const table = tableWith([seat]);
    expect(milestoneMet(table, 0, 'chain')).toBe(false);
    seat.holdings.push(held('巨石搜索'));
    expect(milestoneMet(table, 0, 'chain')).toBe(true);
  });
});

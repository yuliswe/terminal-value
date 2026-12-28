import { ALL_CARD_IDS, cardOf } from '#src/game/cards';
import { INDUSTRIES, STAGES } from '#src/game/constants';
import { COMPANIES } from '#src/game/data/companies';
import { DRIVERS } from '#src/game/data/drivers';
import { MACROS } from '#src/game/data/macros';
import { MILESTONES } from '#src/game/data/milestones';
import { PHILOSOPHIES } from '#src/game/data/philosophies';
import { SETTLEMENT_STEPS } from '#src/game/data/settlementSteps';
import { SKILLS } from '#src/game/data/skills';

describe('card inventory', () => {
  it('has 72 companies, 18 in each industry', () => {
    expect(COMPANIES).toHaveLength(72);
    for (const industry of INDUSTRIES)
      expect(COMPANIES.filter(card => card.industry === industry)).toHaveLength(
        18
      );
  });

  it('gives every company a unique name and id', () => {
    expect(new Set(COMPANIES.map(card => card.name)).size).toBe(72);
    expect(new Set(ALL_CARD_IDS).size).toBe(108);
  });

  it('puts each of the 30 skills on exactly one company', () => {
    const used = COMPANIES.flatMap(card => (card.skill ? [card.skill] : []));
    expect(used).toHaveLength(30);
    expect([...used].sort()).toEqual(Object.keys(SKILLS).sort());
  });

  it('has 36 driver cards of 16 kinds, 4 of them conflict cards', () => {
    const specs = Object.values(DRIVERS);
    expect(specs).toHaveLength(16);
    expect(specs.reduce((sum, spec) => sum + spec.copies, 0)).toBe(36);
    const conflict = specs.filter(spec => spec.conflict);
    expect(conflict.reduce((sum, spec) => sum + spec.copies, 0)).toBe(4);
    expect(
      ALL_CARD_IDS.filter(id => cardOf(id).kind === 'driver')
    ).toHaveLength(36);
  });

  it('has 20 macro cards, 8 of them structural', () => {
    const specs = Object.values(MACROS);
    expect(specs).toHaveLength(20);
    expect(specs.filter(spec => spec.structural)).toHaveLength(8);
  });

  it('has 12 milestones, 2 of them in every game', () => {
    const specs = Object.values(MILESTONES);
    expect(specs).toHaveLength(12);
    expect(specs.filter(spec => spec.always).map(spec => spec.id)).toEqual([
      'scale',
      'capital',
    ]);
  });

  it('has three philosophy tiles with two sides each, and nine settlement steps', () => {
    expect(PHILOSOPHIES.map(spec => spec.sides.length)).toEqual([2, 2, 2]);
    expect(SETTLEMENT_STEPS).toHaveLength(9);
  });
});

describe('company numbers follow the life-cycle rules', () => {
  const byStage = (stage: string) =>
    COMPANIES.filter(card => card.stage === stage);

  it('uses only the four stages and risks from 0 to 4', () => {
    for (const card of COMPANIES) {
      expect(STAGES).toContain(card.stage);
      expect(card.risk).toBeGreaterThanOrEqual(0);
      expect(card.risk).toBeLessThanOrEqual(4);
    }
  });

  it('startups: no positive cash flow, risk 3, six growth spaces, price base 1', () => {
    for (const card of byStage('startup')) {
      expect(card.cashFlow).toBeLessThanOrEqual(0);
      expect(card).toMatchObject({ risk: 3, growthCap: 6, priceBase: 1 });
    }
  });

  it('growth companies: risk 2, three or four growth spaces, priced on cash flow', () => {
    for (const card of byStage('growth')) {
      expect(card.risk).toBe(2);
      expect([3, 4]).toContain(card.growthCap);
      expect(card.priceBase).toBe(card.cashFlow);
    }
  });

  it('mature companies: cash flow 3 to 5, at most one growth space, priced on cash flow', () => {
    for (const card of byStage('mature')) {
      expect([3, 4, 5]).toContain(card.cashFlow);
      expect(card.growthCap).toBeLessThanOrEqual(1);
      expect(card.priceBase).toBe(card.cashFlow);
    }
  });

  it('declining companies: no growth, and a price base well below the cash flow', () => {
    for (const card of byStage('decline')) {
      expect(card.growthCap).toBe(0);
      expect(card.priceBase).toBeLessThanOrEqual(card.cashFlow - 2);
      expect(card.liquidation).toBeGreaterThanOrEqual(card.cashFlow - 1);
    }
  });

  it('charges a reinvestment cost exactly where there is room to grow', () => {
    for (const card of COMPANIES)
      expect(card.reinvestCost > 0).toBe(card.growthCap > 0);
  });
});

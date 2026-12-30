import { COMPANIES } from '#src/v3/data/companies';
import { P } from '#src/v3/data/params';
import { companyNamed } from '#src/v3/cards';
import {
  cashFlowOf,
  cashFlowParts,
  purchaseParts,
  purchasePrice,
  terminalParts,
  terminalValue,
} from '#src/v3/rules';
import { playRandomly } from '#tests/v3/playRandomly';
import { give, scenario, withSides } from '#tests/v3/scenario';

describe('the parts of a purchase price', () => {
  it('are the pricing base, the multiple and one line for every cut', () => {
    const state = scenario(2);
    withSides(state, 0, 'V', 'N', 'CON');
    state.multiples.I = 5;
    const card = companyNamed('精工轴承');
    const parts = purchaseParts(state, state.players[0], card, true);
    expect(parts).toMatchObject({ base: 6, market: 5, multiple: 5, list: 30 });
    expect(parts.cuts).toEqual([
      { by: 'V', amount: P.V_M },
      { by: 'N', amount: 6 },
      { by: 'CON', amount: P.CON_DISC },
      { by: 'illiq', amount: 6 },
    ]);
    expect(parts.floor).toBe(15);
    expect(parts.price).toBe(15);
  });

  it('take the cuts off in full while the price stays above the floor', () => {
    const state = scenario(2);
    withSides(state, 0, 'V');
    const card = companyNamed('精工轴承');
    const parts = purchaseParts(state, state.players[0], card);
    expect(parts.price).toBe(42 - P.V_M);
    expect(purchaseParts(state, state.players[1], card).cuts).toEqual([]);
  });

  it('say which multiple a card with its own reading was priced at', () => {
    const state = scenario(2);
    const deep = COMPANIES.find(({ skill }) => skill === 'deep')!;
    const low = COMPANIES.find(({ skill }) => skill === 'lowbeta')!;
    state.multiples[deep.industry] = 11;
    state.multiples[low.industry] = 13;
    const [seat] = state.players;
    expect(purchaseParts(state, seat, deep).multiple).toBe(P.MMIN);
    expect(purchaseParts(state, seat, low).multiple).toBe(state.bases[low.industry]);
  });
});

describe('the parts of a current cash flow', () => {
  it('name the card, growth, markers and supply links', () => {
    const state = scenario(2);
    const car = give(state, 0, '驰远汽车', { growth: 1, efficiency: 1, impairment: 2 });
    give(state, 0, '青柠电子厂');
    expect(cashFlowParts(state.players[0], car)).toEqual({
      printed: 4,
      growth: 3,
      efficiency: 2,
      impairment: -4,
      links: P.LINK,
      focus: 0,
      skill: 0,
      flagship: 0,
      floor: 0,
      total: 7,
    });
  });

  it('keep what a philosophy and a skill add to the links apart', () => {
    const state = scenario(2);
    withSides(state, 0, 'FOC');
    const early = COMPANIES.find(({ skill }) => skill === 'earlyrev')!;
    const pay = give(state, 0, early.name);
    const supplier = COMPANIES.find(
      card => card.id !== early.id && card.provides.includes(early.needs[0])
    )!;
    give(state, 0, supplier.name);
    const parts = cashFlowParts(state.players[0], pay);
    expect(parts).toMatchObject({ links: P.LINK, focus: P.FOC_ADD, skill: 2 });
  });

  it('show what lifts a mature company back to 0', () => {
    const state = scenario(2);
    const axle = give(state, 0, '精工轴承', { impairment: 5 });
    const parts = cashFlowParts(state.players[0], axle);
    expect(parts).toMatchObject({ floor: 4, total: 0 });
  });
});

describe('the parts of a terminal value', () => {
  it('are the cash flow and ten less the risk', () => {
    const state = scenario(2);
    const axle = give(state, 0, '精工轴承', { diluted: true, pillMarkers: 1 });
    expect(terminalParts(state, state.players[0], axle)).toEqual({
      by: 'risk',
      cashFlow: 6,
      risk: 2,
      multiple: 8,
      markers: 2,
      lost: 2 * P.DIL_TM,
      value: 12,
    });
  });

  it('say when a multiple comes from the market instead', () => {
    const state = scenario(2);
    const card = COMPANIES.find(({ skill }) => skill === 'relval')!;
    const hive = give(state, 0, card.name);
    const supplier = COMPANIES.find(
      other => other.id !== card.id && other.provides.includes(card.needs[0])
    )!;
    give(state, 0, supplier.name);
    const parts = () => terminalParts(state, state.players[0], hive);
    state.multiples[card.industry] = 3;
    expect(parts().by).toBe('risk');
    state.multiples[card.industry] = 13;
    expect(parts()).toMatchObject({ by: 'relval', multiple: 13 });
    withSides(state, 0, 'K');
    expect(parts()).toMatchObject({ by: 'K', multiple: 13 });
  });

  it('say when a declining company scores its liquidation value', () => {
    const state = scenario(2);
    const shop = give(state, 0, '老街影楼');
    const parts = () => terminalParts(state, state.players[0], shop);
    expect(parts()).toMatchObject({ by: 'liquidation', multiple: 0, value: 10 });
    shop.restructured = true;
    expect(parts()).toMatchObject({ by: 'risk', value: 72 });
  });
});

describe('the parts, in whole random games', () => {
  it('always add up to what the rules charge and score', () => {
    playRandomly(3, 41, state => {
      for (const seat of state.players) {
        for (const holding of seat.holdings) {
          const flow = cashFlowParts(seat, holding);
          const { total, ...rest } = flow;
          const sum = Object.values(rest).reduce((acc, part) => acc + part, 0);
          expect(sum).toBe(total);
          expect(cashFlowOf(seat, holding)).toBe(total);
          const end = terminalParts(state, seat, holding);
          expect(terminalValue(state, seat, holding).value).toBe(end.value);
          if (end.by !== 'liquidation')
            expect(end.value).toBe(
              Math.max(0, Math.max(0, total) * (end.multiple - end.lost))
            );
        }
        for (const cardId of state.market.filter(id => id !== null)) {
          const card = COMPANIES.find(({ id }) => id === cardId)!;
          const parts = purchaseParts(state, seat, card);
          const cut = parts.cuts.reduce((acc, { amount }) => acc + amount, 0);
          expect(parts.price).toBe(Math.max(parts.floor, parts.list - cut));
          expect(purchasePrice(state, seat, card)).toBe(parts.price);
        }
      }
    });
  });
});

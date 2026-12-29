import { companyOf } from '#src/v3/cards';
import type { Holding } from '#src/v3/types';

/** A company as it lies in front of its buyer right after the purchase. */
export function newHolding(cardId: string, pricePaid = 0): Holding {
  const card = companyOf(cardId);
  return {
    cardId,
    growth: 0,
    stepsThisYear: 0,
    efficiency: 0,
    boughtEfficiency: 0,
    brandMarkers: 0,
    impairment: 0,
    riskMod: 0,
    moat: false,
    restructured: false,
    isNew: true,
    paid: pricePaid,
    pricePaid,
    age: 0,
    debt: 0,
    diluted: false,
    pillMarkers: 0,
    // 专利期: a pharma company that is bought already mature gets its markers at once.
    patents: card.industry === 'H' && card.stage === 'M' ? 3 : 0,
    freeReinvest: false,
    reinvestments: 0,
    skillUsedThisYear: false,
    onceUsed: false,
    liquidationSpent: false,
    orders: {},
  };
}

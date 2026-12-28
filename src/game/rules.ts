import { companyOf } from '#src/game/cards';
import {
  BASELINE,
  COLLATERAL_BONUS,
  CONSOLIDATION_BONUS,
  CREDIT_RATING_INTEREST_CUT,
  DEBT_CASH,
  EQUITY_CASH,
  EQUITY_PHILOSOPHY_BONUS,
  GROWTH_REINVEST_LIMIT,
  LEVERAGE_INTEREST_CUT,
  MAX_HOLDINGS,
  MULTIPLE_MAX,
  REINVEST_LIMIT,
  RISK_MAX,
  SHELL_BONUS,
  SUM_OF_PARTS_BONUS,
  TERMINAL_BASE,
  VALUE_DISCOUNT_DECLINE,
  VALUE_DISCOUNT_MATURE,
} from '#src/game/constants';
import { MACROS } from '#src/game/data/macros';
import type {
  CompanyCard,
  Holding,
  Industry,
  MacroId,
  Philosophies,
  Seat,
  SkillId,
} from '#src/game/types';

type Multiples = Record<Industry, number>;

export function skillOf(holding: Holding): SkillId | undefined {
  return companyOf(holding.cardId).skill;
}

export function hasSkill(seat: Seat, skill: SkillId): boolean {
  return seat.holdings.some(holding => skillOf(holding) === skill);
}

export function findHolding(seat: Seat, cardId: string): Holding | undefined {
  return seat.holdings.find(holding => holding.cardId === cardId);
}

export function isGrownUp(holding: Holding): boolean {
  const { growthCap } = companyOf(holding.cardId);
  return growthCap > 0 && holding.growth >= growthCap;
}

export function riskOf(holding: Holding): number {
  const base = companyOf(holding.cardId).risk + holding.riskMod;
  const risk = base - (isGrownUp(holding) ? 1 : 0);
  return Math.max(0, Math.min(RISK_MAX, risk));
}

export function terminalMultiple(holding: Holding): number {
  return TERMINAL_BASE - riskOf(holding);
}

/** Efficiency markers, plus the one that vertical integration counts as. */
export function efficiencyOf(holding: Holding, seat: Seat): number {
  const card = companyOf(holding.cardId);
  const integrated =
    card.skill === 'verticalIntegration' &&
    seat.holdings.some(
      other =>
        other.cardId !== holding.cardId &&
        companyOf(other.cardId).industry === card.industry
    );
  return holding.efficiency + (integrated ? 1 : 0);
}

export function currentCashFlow(holding: Holding, seat: Seat): number {
  const card = companyOf(holding.cardId);
  const flow =
    card.cashFlow +
    holding.growth +
    efficiencyOf(holding, seat) -
    holding.impairment;
  return card.stage === 'decline' ? Math.max(flow, 0) : flow;
}

export function totalCashFlow(seat: Seat): number {
  return seat.holdings.reduce(
    (sum, holding) => sum + currentCashFlow(holding, seat),
    0
  );
}

/** The multiple a company is bought at. Low beta reads the lower of two. */
export function buyMultiple(card: CompanyCard, multiples: Multiples): number {
  const multiple = multiples[card.industry];
  return card.skill === 'lowBeta'
    ? Math.min(multiple, BASELINE[card.industry])
    : multiple;
}

/** The multiple the market pays: used when selling and for market scoring. */
export function marketMultiple(
  card: CompanyCard,
  multiples: Multiples
): number {
  const multiple = multiples[card.industry];
  return card.skill === 'lowBeta'
    ? Math.max(multiple, BASELINE[card.industry])
    : multiple;
}

export function sellMultipleBeforePremium(
  card: CompanyCard,
  multiples: Multiples
): number {
  const multiple = marketMultiple(card, multiples);
  return card.skill === 'takeoverTarget'
    ? Math.min(MULTIPLE_MAX, multiple + 1)
    : multiple;
}

export function canUseControlPremium(
  card: CompanyCard,
  multiples: Multiples
): boolean {
  return sellMultipleBeforePremium(card, multiples) < MULTIPLE_MAX;
}

export function acquirePrice(args: {
  card: CompanyCard;
  multiples: Multiples;
  philosophies: Philosophies;
  illiquidity?: boolean;
}): number {
  const { card, multiples, philosophies, illiquidity } = args;
  let price = card.priceBase * buyMultiple(card, multiples);
  if (philosophies.valuation === 'intrinsic') price -= card.priceBase;
  if (philosophies.picking === 'value') {
    if (card.stage === 'mature') price -= VALUE_DISCOUNT_MATURE;
    if (card.stage === 'decline') price -= VALUE_DISCOUNT_DECLINE;
  }
  if (illiquidity) price -= card.priceBase;
  return Math.max(1, price);
}

/** Why this seat may not acquire the company, or null if it may. */
export function acquireBlock(
  seat: Seat,
  card: CompanyCard,
  price: number
): string | null {
  if (seat.holdings.length >= MAX_HOLDINGS) return '已经持有 5 家公司';
  if (seat.philosophies.picking === 'growth' && card.stage === 'decline')
    return '成长派不能收购衰退期公司';
  if (seat.philosophies.picking === 'value' && card.stage === 'startup')
    return '价值派不能收购初创期公司';
  if (seat.cash < price) return '现金不够';
  return null;
}

export function saleBase(holding: Holding, seat: Seat): number {
  const card = companyOf(holding.cardId);
  const base =
    card.priceBase +
    holding.growth +
    efficiencyOf(holding, seat) -
    holding.impairment;
  return Math.max(base, 0);
}

export function salePrice(args: {
  holding: Holding;
  seat: Seat;
  multiples: Multiples;
  controlPremium?: boolean;
}): number {
  const { holding, seat, multiples, controlPremium } = args;
  const card = companyOf(holding.cardId);
  const before = sellMultipleBeforePremium(card, multiples);
  const multiple = controlPremium ? Math.min(MULTIPLE_MAX, before + 1) : before;
  let price = saleBase(holding, seat) * multiple;
  if (card.skill === 'sumOfTheParts') price += SUM_OF_PARTS_BONUS;
  if (card.skill === 'consolidation') price += CONSOLIDATION_BONUS;
  return price;
}

export function liquidationValue(holding: Holding): number {
  const card = companyOf(holding.cardId);
  const doubled = card.skill === 'hiddenAssets' ? 2 : 1;
  const bonus = card.skill === 'shellCompany' ? SHELL_BONUS : 0;
  return card.liquidation * doubled + bonus;
}

export function reinvestLimit(holding: Holding, seat: Seat): number {
  const base =
    seat.philosophies.picking === 'growth'
      ? GROWTH_REINVEST_LIMIT
      : REINVEST_LIMIT;
  return base + (skillOf(holding) === 'cashBurn' ? 1 : 0);
}

/** Cost of the next growth marker, given how many were placed this action. */
export function reinvestCost(
  holding: Holding,
  seat: Seat,
  placedThisAction: number
): number {
  const card = companyOf(holding.cardId);
  if (card.skill === 'networkEffect' && holding.growth >= 2) return 0;
  let cost = card.reinvestCost;
  if (card.skill === 'employeeOptions') cost -= 1;
  if (seat.philosophies.picking === 'growth') cost -= 1;
  cost = Math.max(1, cost);
  if (card.skill === 'brand' && placedThisAction === 0)
    cost = Math.max(1, cost - 2);
  return cost;
}

export function growthRoom(holding: Holding): number {
  return companyOf(holding.cardId).growthCap - holding.growth;
}

export function debtCap(seat: Seat): number {
  const supporting = seat.holdings.filter(holding => {
    const { stage } = companyOf(holding.cardId);
    return stage === 'mature' || stage === 'decline';
  }).length;
  return (
    supporting +
    (seat.philosophies.financing === 'leverage' ? 1 : 0) +
    (hasSkill(seat, 'license') ? 1 : 0)
  );
}

export function debtProceeds(seat: Seat): number {
  return DEBT_CASH + (hasSkill(seat, 'collateral') ? COLLATERAL_BONUS : 0);
}

export function equityProceeds(seat: Seat): number {
  return (
    EQUITY_CASH +
    (seat.philosophies.financing === 'equity' ? EQUITY_PHILOSOPHY_BONUS : 0)
  );
}

export function interestDue(seat: Seat, macro: MacroId): number {
  let interest = seat.debt * (macro === 'hike' ? 2 : 1);
  if (seat.philosophies.financing === 'leverage')
    interest -= LEVERAGE_INTEREST_CUT;
  if (hasSkill(seat, 'creditRating')) interest -= CREDIT_RATING_INTEREST_CUT;
  return Math.max(0, interest);
}

/** Which way this year's macro card moves an industry's multiple. */
export function macroDirection(macro: MacroId, industry: Industry): number {
  return Math.sign(MACROS[macro].multiples[industry] ?? 0);
}

function macroLowersAnyMultiple(macro: MacroId): boolean {
  return Object.values(MACROS[macro].multiples).some(delta => delta < 0);
}

/** Year-end bonuses from skills that only change the cash received this year. */
function yearEndSkillFlow(
  flow: number,
  holding: Holding,
  seat: Seat,
  macro: MacroId
): number {
  const card = companyOf(holding.cardId);
  const direction = macroDirection(macro, card.industry);
  switch (card.skill) {
    case 'defensive':
      return flow + (macroLowersAnyMultiple(macro) ? 1 : 0);
    case 'cyclical':
      if (direction > 0) return flow + 2;
      if (direction < 0 && flow > 0) return Math.max(0, flow - 2);
      return flow;
    case 'reserves':
      return flow + (direction > 0 ? 3 : 0);
    case 'financialLeverage':
      return flow + Math.min(2, seat.debt);
    default:
      return flow;
  }
}

/** This year's event card, applied to one company's cash flow. */
function macroEventFlow(
  flow: number,
  holding: Holding,
  macro: MacroId
): number {
  const card = companyOf(holding.cardId);
  const shielded = card.skill === 'defensive';
  switch (macro) {
    case 'recession':
      return card.industry === 'resources' && !shielded
        ? Math.min(flow, 0)
        : flow;
    case 'boom':
      return card.industry === 'resources' && flow > 0 ? flow * 2 : flow;
    case 'consumerUpgrade':
      return card.industry === 'consumer' ? flow + 1 : flow;
    case 'taxCut':
      return card.stage === 'mature' ? flow + 1 : flow;
    case 'creditCrunch':
      return card.industry === 'finance' && flow > 0 && !shielded
        ? flow - 1
        : flow;
    case 'panic':
      return riskOf(holding) >= 2 && flow > 0 && !shielded ? flow - 1 : flow;
    case 'burst':
      return flow < 0 ? flow - 1 : flow;
    default:
      return flow;
  }
}

/** The cash one company actually pays at this year's settlement. */
export function yearEndCashFlow(
  holding: Holding,
  seat: Seat,
  macro: MacroId
): number {
  const withSkills = yearEndSkillFlow(
    currentCashFlow(holding, seat),
    holding,
    seat,
    macro
  );
  return macroEventFlow(withSkills, holding, macro);
}

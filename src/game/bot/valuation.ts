import { companyOf, driverTypeOf } from '#src/game/cards';
import {
  BASELINE,
  MULTIPLE_MAX,
  MULTIPLE_MIN,
  NET_CASH_BONUS,
  RISK_MAX,
  TERMINAL_BASE,
} from '#src/game/constants';
import { MACROS } from '#src/game/data/macros';
import { newHolding } from '#src/game/draft';
import {
  acquirePrice,
  currentCashFlow,
  efficiencyOf,
  liquidationValue,
  terminalMultiple,
} from '#src/game/rules';
import type { BotContext } from '#src/game/bot/context';
import type { CompanyCard, Holding, Industry, SkillId } from '#src/game/types';

const GROWTH_CONFIDENCE = 0.8;

function clampMultiple(value: number): number {
  return Math.max(MULTIPLE_MIN, Math.min(MULTIPLE_MAX, value));
}

/** The industry multiple after this year's mean reversion and macro card. */
function nextMultiple(context: BotContext, industry: Industry): number {
  const { multiples, macro } = context.state;
  const current = multiples[industry];
  const reverted = current + Math.sign(BASELINE[industry] - current);
  return clampMultiple(reverted + (MACROS[macro].multiples[industry] ?? 0));
}

export function expectedMultiple(
  context: BotContext,
  industry: Industry,
  rem: number
): number {
  if (rem === 0) return context.state.multiples[industry];
  const longRun = BASELINE[industry] + 0.45;
  const next = nextMultiple(context, industry);
  return rem === 1 ? 0.6 * next + 0.4 * longRun : 0.3 * next + 0.7 * longRun;
}

/** The multiple the bot expects to score this company at. */
export function endMultiple(
  context: BotContext,
  holding: Holding,
  rem: number
): number {
  if (context.plan.valuation !== 'market') return terminalMultiple(holding);
  const card = companyOf(holding.cardId);
  const expected = expectedMultiple(context, card.industry, rem);
  return card.skill === 'lowBeta'
    ? Math.max(expected, BASELINE[card.industry])
    : expected;
}

/** Permanent marker this year's structural macro card will put on a company. */
export function structuralAdjust(
  context: BotContext,
  holding: Holding
): number {
  const [direction, industry] = context.state.macro.split('-');
  if (industry !== companyOf(holding.cardId).industry) return 0;
  if (direction === 'tailwind') return 1;
  return direction === 'headwind' && !holding.moat ? -1 : 0;
}

export function isDeclining(holding: Holding): boolean {
  return companyOf(holding.cardId).stage === 'decline' && !holding.restructured;
}

function declineFloor(holding: Holding): number {
  return companyOf(holding.cardId).skill === 'longTail' ? 2 : 0;
}

/** Cash a company still pays, plus what it scores, if nothing more is done. */
export function holdValue(
  context: BotContext,
  holding: Holding,
  rem: number
): number {
  const { me } = context;
  const flow =
    currentCashFlow(holding, me) +
    (rem > 0 ? structuralAdjust(context, holding) : 0);
  const multiple = endMultiple(context, holding, rem);
  let income = flow * rem;
  let end = Math.max(flow, 0) * multiple;
  if (isDeclining(holding)) {
    const floor = declineFloor(holding);
    const flowAfter = (years: number) =>
      Math.min(flow, Math.max(flow - years, floor));
    income = 0;
    for (let year = 0; year < rem; year++) income += flowAfter(year);
    end = Math.max(flowAfter(rem) * multiple, liquidationValue(holding) * 0.85);
  }
  if (companyOf(holding.cardId).skill === 'crossHoldings') {
    const others = me.holdings.filter(h => h.cardId !== holding.cardId).length;
    end += 2 * Math.max(others, 3);
  }
  return income + end;
}

/** Rough cost of one growth marker, with skill discounts averaged in. */
export function approxReinvestCost(
  context: BotContext,
  holding: Holding
): number {
  const card = companyOf(holding.cardId);
  const discount =
    (card.skill === 'employeeOptions' ? 1 : 0) +
    (context.plan.picking === 'growth' ? 1 : 0);
  const cost = Math.max(1, card.reinvestCost - discount);
  return (
    (cost - (card.skill === 'brand' ? 0.7 : 0)) *
    (card.skill === 'networkEffect' ? 0.5 : 1)
  );
}

export function plannedReinvestLimit(
  context: BotContext,
  holding: Holding
): number {
  const base = context.plan.picking === 'growth' ? 3 : 2;
  return base + (companyOf(holding.cardId).skill === 'cashBurn' ? 1 : 0);
}

/** Value of a company if the bot also fills its growth track over time. */
export function projectedValue(
  context: BotContext,
  holding: Holding,
  rem: number
): number {
  const base = holdValue(context, holding, rem);
  const card = companyOf(holding.cardId);
  if (card.growthCap - holding.growth <= 0 || rem <= 0) return base;

  const cost = approxReinvestCost(context, holding);
  const limit = plannedReinvestLimit(context, holding);
  const flowBeforeGrowth =
    card.cashFlow +
    efficiencyOf(holding, context.me) -
    holding.impairment +
    structuralAdjust(context, holding);
  const multipleNow = endMultiple(context, holding, rem);
  let growth = holding.growth;
  let income = 0;
  let spent = 0;
  for (let year = 0; year < rem; year++) {
    const worthIt = rem - year + multipleNow - cost > 0.5;
    const placed = worthIt ? Math.min(limit, card.growthCap - growth) : 0;
    growth += placed;
    spent += placed * cost;
    income += flowBeforeGrowth + growth;
  }
  const grownRisk = Math.max(
    0,
    Math.min(
      RISK_MAX,
      card.risk + holding.riskMod - (growth >= card.growthCap ? 1 : 0)
    )
  );
  const multiple =
    context.plan.valuation === 'market'
      ? expectedMultiple(context, card.industry, rem)
      : TERMINAL_BASE - grownRisk;
  const full =
    income + Math.max(flowBeforeGrowth + growth, 0) * multiple - spent;
  return base + GROWTH_CONFIDENCE * Math.max(full - base, 0);
}

type SkillValue = (context: BotContext, rem: number) => number;

const SKILL_VALUES: Partial<Record<SkillId, SkillValue>> = {
  license: ({ plan }) => (plan.financing === 'equity' ? 0 : 1),
  buyback: ({ me, plan }, rem) => {
    if (me.dilution > 0) return 5 * Math.min(me.dilution, rem);
    return plan.financing === 'leverage' ? 0 : 3;
  },
  shellCompany: () => 2.5,
  defensive: (_, rem) => 0.15 * rem,
  moat: (_, rem) => 0.1 * rem,
  cyclical: (_, rem) => 0.05 * rem,
  reserves: (_, rem) => 0.6 * rem,
  employeeOptions: (_, rem) => (rem >= 3 ? -8 : 0),
  netOperatingLosses: (_, rem) => (rem >= 3 ? 4 : 0),
  operatingLeverage: (_, rem) => (rem >= 3 ? 0.6 * (rem + 6) : 0),
  financingRound: ({ plan }, rem) =>
    plan.financing === 'leverage' ? 0 : 0.7 * (rem + 7),
  retainedEarnings: (_, rem) => (rem >= 3 ? 3 : 1),
  takeoverTarget: () => 3,
  netCash: () => NET_CASH_BONUS,
  creditRating: ({ me, plan }, rem) =>
    me.debt > 0 || plan.financing === 'leverage' ? 0.8 * rem : 0.2 * rem,
  collateral: ({ plan }) => (plan.financing === 'equity' ? 0 : 2),
  sumOfTheParts: () => 2,
  financialLeverage: ({ me, plan }, rem) => {
    if (me.debt > 0) return Math.min(2, me.debt) * rem;
    return plan.financing === 'equity' ? 0 : 0.5 * rem;
  },
  managementChange: ({ plan }) => (plan.valuation === 'market' ? 0 : 6),
  turnaround: () => 2,
  hiddenAssets: () => 3,
  consolidation: () => 2.5,
  lowBeta: () => 2,
};

/** Hand cards that are played alongside a purchase or a sale. */
export function hasDriverInHand(
  context: BotContext,
  type: 'illiquidity' | 'controlPremium'
): boolean {
  return context.me.hand.some(cardId => driverTypeOf(cardId) === type);
}

export function wouldUseIlliquidity(
  context: BotContext,
  card: CompanyCard
): boolean {
  return card.priceBase >= 2 && hasDriverInHand(context, 'illiquidity');
}

export function botPrice(context: BotContext, card: CompanyCard): number {
  return acquirePrice({
    card,
    multiples: context.state.multiples,
    philosophies: context.me.philosophies,
    illiquidity: wouldUseIlliquidity(context, card),
  });
}

/** Net worth of buying a company now: what it brings minus what it costs. */
export function companyValue(
  context: BotContext,
  card: CompanyCard,
  rem: number
): number {
  // Bought in the final year, a company only scores what was paid for it.
  if (rem === 0) return -1;
  const holding = newHolding(card.id, 0);
  let skillValue = card.skill
    ? (SKILL_VALUES[card.skill]?.(context, rem) ?? 0)
    : 0;
  if (card.skill === 'firstMover') {
    holding.growth = 1;
    skillValue = -approxReinvestCost(context, holding);
  }
  return (
    projectedValue(context, holding, rem) - botPrice(context, card) + skillValue
  );
}

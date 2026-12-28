import { cardOf, companyOf } from '#src/game/cards';
import {
  INDUSTRIES,
  MULTIPLE_MAX,
  MULTIPLE_MIN,
  RISK_MAX,
} from '#src/game/constants';
import { DRIVERS } from '#src/game/data/drivers';
import { currentCashFlow, growthRoom, riskOf } from '#src/game/rules';
import { scoreSeat } from '#src/game/scoring';
import type { BotContext } from '#src/game/bot/context';
import { endMultiple, holdValue, isDeclining } from '#src/game/bot/valuation';
import type {
  Action,
  DriverTargets,
  DriverType,
  Holding,
  Industry,
  Stage,
} from '#src/game/types';

/** How much a play is worth to the bot, and the targets it would pick. */
type Play = { value: number; targets: DriverTargets };
type Scorer = (context: BotContext, cost: number) => Play | null;

function stageOf(holding: Holding): Stage {
  return companyOf(holding.cardId).stage;
}

function bestHolding(
  context: BotContext,
  score: (holding: Holding) => number | null
): Play | null {
  let best: Play | null = null;
  for (const holding of context.me.holdings) {
    const value = score(holding);
    if (value !== null && (!best || value > best.value))
      best = { value, targets: { target: holding.cardId } };
  }
  return best;
}

const margin: Scorer = (context, cost) =>
  bestHolding(context, holding => {
    if (!['mature', 'decline'].includes(stageOf(holding))) return null;
    const { rem, me } = context;
    const flow = currentCashFlow(holding, me);
    const fading = isDeclining(holding);
    const years = fading ? Math.min(rem, flow) : rem;
    const keepsValue = !(fading && flow <= rem);
    return years + (keepsValue ? endMultiple(context, holding, rem) : 0) - cost;
  });

const scale: Scorer = (context, cost) =>
  bestHolding(context, holding => {
    if (!['startup', 'growth'].includes(stageOf(holding))) return null;
    const positive = currentCashFlow(holding, context.me) >= 0;
    const multiple = endMultiple(context, holding, context.rem);
    return context.rem + multiple * (positive ? 1 : 0.5) - cost;
  });

function riskCut(bonus: number): Scorer {
  return (context, cost) =>
    bestHolding(context, holding => {
      if (riskOf(holding) <= 0 || context.plan.valuation === 'market')
        return null;
      const { rem, me } = context;
      const flow = currentCashFlow(holding, me);
      const scored = isDeclining(holding)
        ? Math.max(flow - rem, 0)
        : Math.max(flow, 0) +
          (rem > 1 ? 0.6 * Math.max(growthRoom(holding), 0) : 0);
      return scored - cost + bonus;
    });
}

const rnd: Scorer = context =>
  bestHolding(context, holding => {
    const room = growthRoom(holding);
    if (room <= 0 || !['startup', 'growth'].includes(stageOf(holding)))
      return null;
    const { rem, me, plan } = context;
    const placed = Math.min(2, room);
    const fills = placed === room && plan.valuation !== 'market';
    return (
      placed * (rem + endMultiple(context, holding, rem)) +
      (fills ? currentCashFlow(holding, me) + placed : 0)
    );
  });

const synergy: Scorer = (context, cost) => {
  let best: Play | null = null;
  for (const industry of INDUSTRIES) {
    const pair = context.me.holdings
      .filter(holding => companyOf(holding.cardId).industry === industry)
      .sort((a, b) => riskOf(a) - riskOf(b))
      .slice(0, 2);
    if (pair.length < 2) continue;
    const value =
      pair.reduce(
        (sum, holding) =>
          sum + context.rem + endMultiple(context, holding, context.rem),
        0
      ) - cost;
    if (!best || value > best.value)
      best = {
        value,
        targets: { target: pair[0].cardId, target2: pair[1].cardId },
      };
  }
  return best;
};

/** What stopping the decline is worth: restored flow against the fading one. */
export function recoveryValue(context: BotContext, holding: Holding): number {
  const card = companyOf(holding.cardId);
  const restored = card.cashFlow + holding.growth + holding.efficiency;
  const { rem } = context;
  return (
    restored * rem +
    restored * endMultiple(context, holding, rem) -
    holdValue(context, holding, rem)
  );
}

const restructure: Scorer = (context, cost) =>
  bestHolding(context, holding =>
    isDeclining(holding) ? recoveryValue(context, holding) - cost : null
  );

const normalize: Scorer = (context, cost) =>
  bestHolding(context, holding => {
    if (holding.impairment <= 0) return null;
    const { rem, me } = context;
    const flow = currentCashFlow(holding, me);
    const fading = isDeclining(holding);
    const years = fading ? Math.min(rem, flow + 1) : rem;
    const keepsValue = !fading || flow > rem;
    return years + (keepsValue ? endMultiple(context, holding, rem) : 0) - cost;
  });

const workingCapital: Scorer = context => {
  const count = context.me.holdings.length;
  return count > 0 ? { value: count, targets: {} } : null;
};

const dividend: Scorer = context => {
  const best = bestHolding(context, holding => {
    const flow = currentCashFlow(holding, context.me);
    const pays = ['mature', 'decline'].includes(stageOf(holding)) && flow > 0;
    return pays ? flow : null;
  });
  return best && (best.value >= 4 || context.rem <= 1) ? best : null;
};

const dueDiligence: Scorer = context => {
  if (context.rem < 1) return null;
  return { value: context.rem >= 2 ? 2 : 1, targets: {} };
};

function positiveFlow(
  context: BotContext,
  playerIndex: number,
  industry: Industry
) {
  const player = context.state.players[playerIndex];
  return player.holdings
    .filter(holding => companyOf(holding.cardId).industry === industry)
    .reduce(
      (sum, holding) => sum + Math.max(currentCashFlow(holding, player), 0),
      0
    );
}

/** Rating cards only matter to players who score at market multiples. */
function rating(up: boolean): Scorer {
  return context => {
    const { state, index, plan, rem } = context;
    if (state.trigger !== null) return null;
    const late = rem <= 1 ? 1 : 0.25;
    let best: Play | null = null;
    for (const industry of INDUSTRIES) {
      const multiple = state.multiples[industry];
      if (up ? multiple >= MULTIPLE_MAX : multiple <= MULTIPLE_MIN) continue;
      const own =
        plan.valuation === 'market'
          ? positiveFlow(context, index, industry)
          : 0;
      const rivals = state.players.reduce(
        (sum, player, playerIndex) =>
          playerIndex !== index && player.philosophies.valuation === 'market'
            ? sum + positiveFlow(context, playerIndex, industry)
            : sum,
        0
      );
      let value = up
        ? (own - 0.3 * rivals) * late
        : (0.4 * rivals - own) * late;
      if (up && plan.valuation !== 'market') value = 0.2;
      if (!best || value > best.value) best = { value, targets: { industry } };
    }
    return best;
  };
}

const short: Scorer = context => {
  const { state, index } = context;
  let best: Play | null = null;
  state.players.forEach((rival, rivalIndex) => {
    if (rivalIndex === index || rival.philosophies.valuation === 'market')
      return;
    const lead = scoreSeat(rival, rivalIndex, state.multiples).total - 60;
    for (const holding of rival.holdings) {
      if (holding.moat || riskOf(holding) >= RISK_MAX) continue;
      const value =
        0.45 * Math.max(currentCashFlow(holding, rival), 0) + 0.02 * lead;
      if (!best || value > best.value)
        best = { value, targets: { target: holding.cardId } };
    }
  });
  return best;
};

const SCORERS: Partial<Record<DriverType, Scorer>> = {
  margin,
  scale,
  wacc: riskCut(0),
  moat: riskCut(0.5),
  rnd,
  synergy,
  restructure,
  normalize,
  workingCapital,
  dividend,
  dueDiligence,
  upgrade: rating(true),
  downgrade: rating(false),
  short,
};

export type ScoredAction = { value: number; action: Action };

/** The best way to play one driver card during an operate action. */
export function scoreDriver(
  context: BotContext,
  cardId: string
): ScoredAction | null {
  const card = cardOf(cardId);
  if (card.kind !== 'driver') return null;
  const play = SCORERS[card.type]?.(context, DRIVERS[card.type].cost);
  if (!play) return null;
  return {
    value: play.value,
    action: { type: 'playDriver', cardId, ...play.targets },
  };
}

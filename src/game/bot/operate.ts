import { driverSpecOf, isCompany } from '#src/game/cards';
import { MAX_DRIVERS_PER_OPERATE, TURNAROUND_COST } from '#src/game/constants';
import { applyAction } from '#src/game/engine';
import {
  currentCashFlow,
  growthRoom,
  reinvestCost,
  reinvestLimit,
  riskOf,
  skillOf,
} from '#src/game/rules';
import { type BotContext, makeContext } from '#src/game/bot/context';
import {
  recoveryValue,
  type ScoredAction,
  scoreDriver,
} from '#src/game/bot/drivers';
import { endMultiple } from '#src/game/bot/valuation';
import type { GameState, OperateProgress } from '#src/game/types';

const MIN_GAIN = 0.5;
const MAX_STEPS = 40;

function bestDriver(context: BotContext, budget: number): ScoredAction | null {
  let best: ScoredAction | null = null;
  for (const cardId of context.me.hand) {
    if (isCompany(cardId) || driverSpecOf(cardId).cost > budget) continue;
    const scored = scoreDriver(context, cardId);
    if (scored && scored.value > 0 && (!best || scored.value > best.value))
      best = scored;
  }
  return best;
}

function bestReinvestment(
  context: BotContext,
  budget: number,
  progress: OperateProgress
): ScoredAction | null {
  const { me, rem, plan } = context;
  let best: ScoredAction | null = null;
  for (const holding of me.holdings) {
    const placed = progress.reinvested[holding.cardId] ?? 0;
    const room = growthRoom(holding);
    if (room <= 0 || placed >= reinvestLimit(holding, me)) continue;
    const cost = reinvestCost(holding, me, placed);
    if (cost > budget) continue;
    const flow = currentCashFlow(holding, me);
    const multiple = endMultiple(context, holding, rem);
    const fills = room === 1 && plan.valuation !== 'market';
    // A marker on a company still losing money adds no terminal value yet.
    const value =
      rem +
      multiple -
      cost +
      (fills ? flow + 1 : 0) -
      (flow < 0 ? multiple : 0);
    if (value > MIN_GAIN && (!best || value > best.value))
      best = { value, action: { type: 'reinvest', cardId: holding.cardId } };
  }
  return best;
}

function bestSkill(
  context: BotContext,
  budget: number,
  progress: OperateProgress
): ScoredAction | null {
  const { me, plan } = context;
  for (const holding of me.holdings) {
    if (progress.skillsUsed.includes(holding.cardId)) continue;
    const action = { type: 'useSkill' as const, cardId: holding.cardId };
    const skill = skillOf(holding);
    if (
      skill === 'managementChange' &&
      riskOf(holding) > 0 &&
      plan.valuation !== 'market'
    )
      return { value: Math.max(currentCashFlow(holding, me), 0), action };
    if (
      skill === 'turnaround' &&
      !holding.restructured &&
      budget >= TURNAROUND_COST
    ) {
      const value = recoveryValue(context, holding) - TURNAROUND_COST;
      if (value > MIN_GAIN) return { value, action };
    }
  }
  return null;
}

/** The most valuable thing left to do inside an operate action, if any. */
export function nextOperateStep(
  context: BotContext,
  budget: number
): ScoredAction | null {
  const { stage } = context.state.turn;
  if (stage.kind !== 'operate') return null;
  const { progress } = stage;
  const driver =
    progress.driversPlayed < MAX_DRIVERS_PER_OPERATE
      ? bestDriver(context, budget)
      : null;
  return (
    driver ??
    bestReinvestment(context, budget, progress) ??
    bestSkill(context, budget, progress)
  );
}

/**
 * Plays a whole operate action on a scratch copy of the game and adds up
 * what the bot thinks each step is worth.
 */
export function operatePlanValue(
  state: GameState,
  index: number,
  budget: number
): { value: number; steps: number } {
  let scratch = applyAction(state, index, { type: 'operate' });
  const startCash = scratch.players[index].cash;
  let value = 0;
  let steps = 0;
  while (steps < MAX_STEPS) {
    const spent = startCash - scratch.players[index].cash;
    const step = nextOperateStep(makeContext(scratch, index), budget - spent);
    if (!step) break;
    scratch = applyAction(scratch, index, step.action);
    value += step.value;
    steps += 1;
  }
  return { value, steps };
}

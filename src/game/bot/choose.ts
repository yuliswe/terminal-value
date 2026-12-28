import { companyOf, isCompany } from '#src/game/cards';
import { ACTION_SLOTS, DEBT_CASH, MAX_HOLDINGS } from '#src/game/constants';
import { applyAction } from '#src/game/engine';
import { claimableMilestones, milestoneSlots } from '#src/game/milestones';
import {
  acquireBlock,
  canUseControlPremium,
  currentCashFlow,
  debtCap,
  debtProceeds,
  equityProceeds,
  growthRoom,
  liquidationValue,
  saleBase,
  salePrice,
  skillOf,
  terminalMultiple,
  totalCashFlow,
} from '#src/game/rules';
import { bestPurchase, cardValue } from '#src/game/bot/cards';
import {
  type BotContext,
  cashReserve,
  makeContext,
} from '#src/game/bot/context';
import { scoreDriver, type ScoredAction } from '#src/game/bot/drivers';
import { nextOperateStep, operatePlanValue } from '#src/game/bot/operate';
import {
  companyValue,
  hasDriverInHand,
  holdValue,
} from '#src/game/bot/valuation';
import type {
  Action,
  ActionSlot,
  Decision,
  GameState,
  Holding,
  PhilosophyTile,
} from '#src/game/types';

const RESEARCH_BASE = 4;

function spendable(context: BotContext): number {
  return context.me.cash - cashReserve(context, totalCashFlow(context.me));
}

function availableSlots(context: BotContext): ActionSlot[] {
  const { state, me } = context;
  return state.turn.final
    ? ACTION_SLOTS
    : ACTION_SLOTS.filter(slot => !me.usedSlots.includes(slot));
}

function researchOption(context: BotContext): ScoredAction {
  const { state, me, rem } = context;
  const horizon = Math.max(rem, 1);
  const goodCompanies = me.hand.filter(cardId => {
    if (!isCompany(cardId)) return false;
    const card = companyOf(cardId);
    const blocked = acquireBlock(me, card, 0);
    return !blocked && companyValue(context, card, horizon) > 2;
  }).length;
  const goodDrivers = me.hand.filter(
    cardId =>
      !isCompany(cardId) && (scoreDriver(context, cardId)?.value ?? 0) > 1
  ).length;
  const urgency = rem >= 2 ? 1 : rem === 1 ? 0.45 : 0;
  let value = RESEARCH_BASE * urgency - 1.3 * goodCompanies - 0.6 * goodDrivers;

  let bestIndex = -1;
  let bestValue = -Infinity;
  state.market.forEach((cardId, marketIndex) => {
    const worth = cardId ? cardValue(context, cardId) : -Infinity;
    if (worth > bestValue) [bestIndex, bestValue] = [marketIndex, worth];
  });
  if (rem >= 1 && bestValue > 4) value += 0.5 * (bestValue - 4) * urgency;
  const action: Action =
    bestIndex >= 0 && bestValue > 3
      ? { type: 'research', source: 'market', marketIndex: bestIndex }
      : { type: 'research', source: 'deck' };
  return { value: Math.max(value, 0.05), action };
}

function acquireOption(context: BotContext): ScoredAction | null {
  const purchase = bestPurchase(context, spendable(context));
  return purchase && purchase.value > 0
    ? { value: purchase.value, action: purchase.action }
    : null;
}

function operateOption(context: BotContext): ScoredAction | null {
  const { state, index, me } = context;
  if (me.holdings.length === 0 && me.hand.every(isCompany)) return null;
  const plan = operatePlanValue(state, index, spendable(context));
  return plan.steps > 0
    ? { value: plan.value, action: { type: 'operate' } }
    : null;
}

/** What extra cash would let the bot do: a better purchase or a bigger operate. */
function gainFromCash(context: BotContext, amount: number): number {
  const { state, index, me } = context;
  const cash = spendable(context);
  const richer = structuredClone(state);
  richer.players[index].cash += amount;
  const richContext = makeContext(richer, index);

  const buyNow = bestPurchase(context, cash)?.value ?? 0;
  const buyRich = bestPurchase(richContext, cash + amount)?.value ?? 0;
  const buyWeight = me.usedSlots.includes('acquire') ? 0.6 : 0.85;
  let gain = (buyRich - buyNow) * buyWeight;
  if (!me.usedSlots.includes('operate') || state.turn.final) {
    const operateNow = operatePlanValue(state, index, cash).value;
    const operateRich = operatePlanValue(richer, index, cash + amount).value;
    gain = Math.max(gain, (operateRich - operateNow) * 0.85);
  }
  return Math.max(gain, 0);
}

function financeOption(context: BotContext): ScoredAction | null {
  const { me, rem } = context;
  if (rem < 1) return null;
  type Raise = { value: number; raise: 'debt' | 'equity' };
  const raises: Raise[] = [];
  const { financing } = me.philosophies;
  if (financing !== 'equity' && me.debt < debtCap(me)) {
    const freeInterest = financing === 'leverage' && me.debt === 0 ? rem : 0;
    const cost = rem + 0.5 - freeInterest;
    raises.push({
      value: gainFromCash(context, debtProceeds(me)) - cost,
      raise: 'debt',
    });
  }
  if (financing !== 'leverage') {
    const proceeds = equityProceeds(me);
    const fundsGrowth = me.holdings.some(
      holding =>
        skillOf(holding) === 'financingRound' && growthRoom(holding) > 0
    );
    const cost = 10 - proceeds + 0.3 - (fundsGrowth ? 0.8 * (rem + 7) : 0);
    raises.push({
      value: gainFromCash(context, proceeds) - cost,
      raise: 'equity',
    });
  }
  const best = raises.sort((a, b) => b.value - a.value)[0];
  const raise = best && best.value > 0 ? best.raise : null;
  const canRepay =
    me.debt > 0 &&
    spendable(context) >= DEBT_CASH + 6 &&
    rem >= 2 &&
    !(financing === 'leverage' && me.debt === 1);
  const repay = canRepay && raise !== 'debt' ? 1 : 0;
  if (!raise && repay === 0) return null;
  return {
    value: Math.max(raise ? best.value : 0, repay ? rem - 0.5 : 0),
    action: { type: 'finance', raise, repay },
  };
}

type ExitChoice = {
  holding: Holding;
  proceeds: number;
  gain: number;
  action: Action;
};

function exitChoices(context: BotContext): ExitChoice[] {
  const { state, me, rem } = context;
  const patience = 1 + 0.08 * Math.min(Math.max(rem - 1, 0), 5);
  const exitsOpen =
    state.milestones.includes('exits4') &&
    !me.milestones.includes('exits4') &&
    (state.claims.exits4?.length ?? 0) < milestoneSlots(state.players.length);
  const bonus = exitsOpen ? 1.5 : 0;
  return me.holdings
    .filter(holding => !holding.isNew)
    .flatMap(holding => {
      const kept = holdValue(context, holding, rem);
      const choices: ExitChoice[] = [];
      const liquidation = liquidationValue(holding);
      choices.push({
        holding,
        proceeds: liquidation,
        gain: liquidation * patience - kept + bonus,
        action: { type: 'exit', cardId: holding.cardId, mode: 'liquidate' },
      });
      const base = saleBase(holding, me);
      if (base > 0) {
        const controlPremium =
          hasDriverInHand(context, 'controlPremium') &&
          base >= 3 &&
          canUseControlPremium(companyOf(holding.cardId), state.multiples);
        const price = salePrice({
          holding,
          seat: me,
          multiples: state.multiples,
          controlPremium,
        });
        choices.push({
          holding,
          proceeds: price,
          gain: price * patience - kept + bonus,
          action: {
            type: 'exit',
            cardId: holding.cardId,
            mode: 'sell',
            controlPremium,
          },
        });
      }
      return choices;
    });
}

/** An exit is worth more when it frees a slot for a better company. */
function exitWithSwap(context: BotContext, choice: ExitChoice): number {
  const { me, rem } = context;
  const liquidatesShell =
    choice.action.type === 'exit' &&
    choice.action.mode === 'liquidate' &&
    skillOf(choice.holding) === 'shellCompany';
  const maySwap =
    me.holdings.length >= MAX_HOLDINGS ||
    me.philosophies.valuation === 'market' ||
    liquidatesShell;
  if (!maySwap || rem === 0) return choice.gain;
  const purchase = bestPurchase(
    context,
    spendable(context) + choice.proceeds,
    true
  );
  return choice.gain + Math.max(purchase?.value ?? 0, 0);
}

function exitOption(context: BotContext): ScoredAction | null {
  let best: ScoredAction | null = null;
  for (const choice of exitChoices(context)) {
    const value = exitWithSwap(context, choice);
    if (value > 0 && (!best || value > best.value))
      best = { value, action: choice.action };
  }
  return best;
}

const OPTIONS: Record<
  ActionSlot,
  (context: BotContext) => ScoredAction | null
> = {
  research: researchOption,
  acquire: acquireOption,
  operate: operateOption,
  finance: financeOption,
  exit: exitOption,
};

function chooseMainAction(context: BotContext): Action {
  const slots = availableSlots(context);
  let best: ScoredAction | null = null;
  for (const slot of slots) {
    const option = OPTIONS[slot](context);
    if (option && (!best || option.value > best.value)) best = option;
  }
  return best?.action ?? { type: 'pass', slot: slots[0] };
}

function chooseSwap(context: BotContext): Action {
  const purchase = bestPurchase(context, spendable(context));
  return purchase && purchase.value > 0
    ? purchase.action
    : { type: 'skipSwap' };
}

function chooseClaim(context: BotContext): Action {
  const { state, index } = context;
  const open = state.turn.claimed ? [] : claimableMilestones(state, index);
  if (open.length === 0) return { type: 'endTurn' };
  const emptiest = [...open].sort(
    (a, b) => (state.claims[a]?.length ?? 0) - (state.claims[b]?.length ?? 0)
  )[0];
  return { type: 'claim', milestone: emptiest };
}

function lowestValued(context: BotContext, cardIds: string[], count: number) {
  return [...cardIds]
    .sort((a, b) => cardValue(context, a) - cardValue(context, b))
    .slice(0, count);
}

function choosePhilosophy(context: BotContext): Action {
  const { me, plan } = context;
  const order: PhilosophyTile[] =
    plan.valuation === 'market'
      ? ['picking', 'valuation', 'financing']
      : ['picking', 'financing', 'valuation'];
  const tile = order.find(candidate => !me.philosophies[candidate])!;
  return { type: 'decidePhilosophy', tile, side: plan[tile] };
}

/** In default, give up the company the bot would miss least. */
function chooseDefault(context: BotContext): Action {
  const { me } = context;
  const keepWorth = (holding: Holding) => {
    const flow = currentCashFlow(holding, me);
    const scored = holding.isNew
      ? holding.paid
      : Math.max(flow, 0) * terminalMultiple(holding);
    return scored + flow * 2 - liquidationValue(holding);
  };
  const victim = [...me.holdings].sort(
    (a, b) => keepWorth(a) - keepWorth(b)
  )[0];
  return { type: 'decideDefault', cardId: victim.cardId };
}

function chooseDecision(context: BotContext, decision: Decision): Action {
  switch (decision.kind) {
    case 'retain':
      return {
        type: 'decideRetain',
        accept: decision.skill === 'retainedEarnings' || decision.amount < 10,
      };
    case 'default':
      return chooseDefault(context);
    case 'philosophy':
      return choosePhilosophy(context);
    case 'discard':
      return {
        type: 'decideDiscard',
        cardIds: lowestValued(context, context.me.hand, decision.count),
      };
  }
}

function chooseForStage(context: BotContext): Action {
  const { stage } = context.state.turn;
  switch (stage.kind) {
    case 'choose':
      return chooseMainAction(context);
    case 'researchKeep':
      return {
        type: 'researchKeep',
        discard: lowestValued(context, stage.cards, 1)[0],
      };
    case 'operate':
      return (
        nextOperateStep(context, spendable(context))?.action ?? {
          type: 'endOperate',
        }
      );
    case 'swap':
      return chooseSwap(context);
    case 'confirm':
      return chooseClaim(context);
  }
}

/** Fallbacks that are always legal, in case a heuristic picks a bad move. */
function safeAction(state: GameState, index: number): Action {
  const context = makeContext(state, index);
  if (state.decision) {
    const { decision } = state;
    if (decision.kind === 'retain')
      return { type: 'decideRetain', accept: false };
    if (decision.kind === 'default') return chooseDefault(context);
    if (decision.kind === 'philosophy') return choosePhilosophy(context);
    return {
      type: 'decideDiscard',
      cardIds: context.me.hand.slice(0, decision.count),
    };
  }
  const { stage } = state.turn;
  if (stage.kind === 'researchKeep')
    return { type: 'researchKeep', discard: stage.cards[0] };
  if (stage.kind === 'operate') return { type: 'endOperate' };
  if (stage.kind === 'swap') return { type: 'skipSwap' };
  if (stage.kind === 'confirm') return { type: 'endTurn' };
  return { type: 'pass', slot: availableSlots(context)[0] };
}

/** Picks the move a computer player makes when the game is waiting on it. */
export function chooseBotAction(state: GameState, index: number): Action {
  const context = makeContext(state, index);
  const action = state.decision
    ? chooseDecision(context, state.decision)
    : chooseForStage(context);
  try {
    applyAction(state, index, action);
    return action;
  } catch {
    return safeAction(state, index);
  }
}

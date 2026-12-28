import { cardOf, companyOf, isCompany } from '#src/game/cards';
import { MAX_HOLDINGS } from '#src/game/constants';
import type { BotContext } from '#src/game/bot/context';
import { scoreDriver } from '#src/game/bot/drivers';
import {
  botPrice,
  companyValue,
  wouldUseIlliquidity,
} from '#src/game/bot/valuation';
import { reinvestCost } from '#src/game/rules';
import { newHolding } from '#src/game/draft';
import type { Action, CompanyCard } from '#src/game/types';

function bannedByPlan(context: BotContext, card: CompanyCard): boolean {
  const { picking } = context.plan;
  return (
    (picking === 'growth' && card.stage === 'decline') ||
    (picking === 'value' && card.stage === 'startup')
  );
}

function bannedByPhilosophy(context: BotContext, card: CompanyCard): boolean {
  const { picking } = context.me.philosophies;
  return (
    (picking === 'growth' && card.stage === 'decline') ||
    (picking === 'value' && card.stage === 'startup')
  );
}

/** How much the bot wants a card in hand. Used for research and discards. */
export function cardValue(context: BotContext, cardId: string): number {
  const card = cardOf(cardId);
  if (card.kind === 'company')
    return bannedByPlan(context, card)
      ? -5
      : companyValue(context, card, context.rem);
  if (card.type === 'illiquidity') return context.rem >= 1 ? 2.5 : 0.3;
  if (card.type === 'controlPremium') return 3;
  const play = scoreDriver(context, cardId)?.value ?? -9;
  return Math.max(play, card.type === 'dividend' ? 3 : 0.5);
}

export type Purchase = { value: number; price: number; action: Action };

/** The best company in hand the bot could buy with this much cash. */
export function bestPurchase(
  context: BotContext,
  cash: number,
  slotWillBeFree = false
): Purchase | null {
  const { me, rem } = context;
  if (me.holdings.length >= MAX_HOLDINGS && !slotWillBeFree) return null;
  let best: Purchase | null = null;
  for (const cardId of me.hand.filter(isCompany)) {
    const card = companyOf(cardId);
    const price = botPrice(context, card);
    if (bannedByPhilosophy(context, card) || price > cash) continue;
    const value = companyValue(context, card, rem);
    if (best && value <= best.value) continue;
    const firstMoverCost =
      card.skill === 'firstMover'
        ? reinvestCost(newHolding(cardId, 0), me, 0)
        : 0;
    best = {
      value,
      price,
      action: {
        type: 'acquire',
        cardId,
        illiquidity: wouldUseIlliquidity(context, card),
        firstMover:
          card.skill === 'firstMover' && me.cash >= price + firstMoverCost,
      },
    };
  }
  return best;
}

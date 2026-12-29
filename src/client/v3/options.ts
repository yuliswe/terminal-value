import { cardOf, companyOf } from '#src/v3/cards';
import type { Action, BackAction } from '#src/v3/game';
import { upgradesOf } from '#src/v3/rules';
import type { ActionSlot, Holding } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

export type OptionOf<K extends Action['kind']> = Extract<Action, { kind: K }>;

/** Sends an action to the server. */
export type OnAction = (action: Action | BackAction) => void;

/** What the server says the viewer may do right now, narrowed to one kind of action. */
export function optionsOf<K extends Action['kind']>(
  game: GameView,
  kind: K
): OptionOf<K>[] {
  return game.options.filter(
    (option): option is OptionOf<K> => option.kind === kind
  );
}

/** The actions each of the five slots is for. */
export const SLOT_KINDS: Record<ActionSlot, Action['kind'][]> = {
  research: ['researchMarket', 'researchDeck'],
  acquire: ['acquire', 'hostile'],
  operate: ['playDriver', 'useSkill', 'accelerate'],
  finance: ['issueDebt', 'issueEquity', 'repay'],
  exit: ['sell', 'liquidate'],
};

export function hasOptionsIn(game: GameView, slot: ActionSlot): boolean {
  return game.options.some(option => SLOT_KINDS[slot].includes(option.kind));
}

const SHOWS_CARDS = '会翻开或抽到新牌';
const ASKS_OTHERS = '要等别的玩家回应';
/** Skills that draw cards, ask for a choice or upgrade other companies on an upgrade. */
const UPGRADE_SKILLS = ['ip', 'spinout', 'cross'];

function upgradesNext(holding: Holding): boolean {
  const next = { ...holding, growth: holding.growth + 1 };
  return upgradesOf(next) > upgradesOf(holding);
}

function accelerationFinal(game: GameView, cardId: string): string | null {
  const holding = game.players
    .flatMap(player => player.holdings)
    .find(held => held.cardId === cardId);
  const { skill } = companyOf(cardId);
  return holding && upgradesNext(holding) && UPGRADE_SKILLS.includes(skill)
    ? '升级会触发它的技能，可能抽牌或要你做选择'
    : null;
}

function acquisitionFinal(cardId: string): string | null {
  const { acquire } = companyOf(cardId);
  if (acquire === 'draw' || acquire === 'market') return SHOWS_CARDS;
  return acquire === 'lender' ? '买下后要马上决定用不用「授信」' : null;
}

function drawsCards(cardId: string): boolean {
  const card = cardOf(cardId);
  return card.kind === 'driver' && card.type === 'dd';
}

/**
 * Why this action cannot be taken back with 撤回上一步, or null when it can. The rules already
 * allowed the action; this only decides whether to warn the player.
 */
export function finalBecause(game: GameView, action: Action): string | null {
  switch (action.kind) {
    case 'researchMarket':
    case 'hostile':
    case 'openReport':
      return ASKS_OTHERS;
    case 'researchDeck':
    case 'discardRaid':
    case 'reorganize':
      return SHOWS_CARDS;
    case 'acquire':
      return acquisitionFinal(action.cardId);
    case 'playDriver':
      return drawsCards(action.cardId) ? SHOWS_CARDS : null;
    case 'accelerate':
      return accelerationFinal(game, action.cardId);
    case 'sell':
      if (action.asks) return ASKS_OTHERS;
      return companyOf(action.cardId).skill === 'carveout' ? SHOWS_CARDS : null;
    case 'liquidate':
      return companyOf(action.cardId).skill === 'breakup' ? SHOWS_CARDS : null;
    default:
      return null;
  }
}

import type { Action, BackAction, FinalReason, Offered } from '#src/v3/game';
import type { ActionSlot } from '#src/v3/types';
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
  acquire: ['acquire', 'buyDirect', 'hostile'],
  operate: ['playDriver', 'useSkill', 'accelerate'],
  finance: ['issueDebt', 'issueEquity', 'repay', 'buyback'],
  exit: ['sell', 'liquidate'],
};

export function hasOptionsIn(game: GameView, slot: ActionSlot): boolean {
  return game.options.some(option => SLOT_KINDS[slot].includes(option.kind));
}

/** The whole warning for a move that cannot be taken back, by the engine's reason. Kept short. */
const FINAL_TEXT: Record<FinalReason, string> = {
  others: '别人要回应，不能撤销',
  cards: '会抽牌，不能撤销',
  rule: '不能撤销',
  turn: '回合结束，不能撤销',
  answer: '不能撤销',
  over: '游戏结束，不能撤销',
};

/**
 * Why this move cannot be taken back with 撤回上一步, or null when it can. The server looked
 * one move ahead and wrote its reason on the option; a move built here, such as an answer to
 * another player, carries none and is not asked about.
 */
export function finalBecause(action: Offered): string | null {
  if (!action.final) return null;
  if (action.kind === 'openReport') return FINAL_TEXT.others;
  return FINAL_TEXT[action.final];
}

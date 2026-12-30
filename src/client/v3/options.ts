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

/** What the player is told about a move that cannot be taken back, by the engine's reason. */
const FINAL_TEXT: Record<FinalReason, string> = {
  others: '要等别的玩家回应',
  cards: '会翻开或抽到新牌',
  rule: '按规则不能反悔',
  turn: '这个回合到此为止',
  answer: '这个决定是定下来的',
  over: '游戏到此结束',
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

import { hasOptionsIn, optionsOf, SLOT_KINDS } from '#src/client/v3/options';
import { type GamePlay, playsOf } from '#src/client/v3/select/plays';
import type { Action } from '#src/v3/game';
import type { DecisionKind } from '#src/v3/state';
import type { ActionSlot } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

/** Decisions whose cards lie on the table, so they are answered by choosing them there. */
const TABLE_DECISIONS = [
  'discard',
  'pickMarket',
  'lender',
  'default',
  'spinout',
] as const satisfies DecisionKind[];

export type TableDecision = (typeof TABLE_DECISIONS)[number];
/** What the cards on the table are being chosen for. */
export type Mode = ActionSlot | 'opening' | 'orders' | TableDecision;

export function isTableDecision(mode: string): mode is TableDecision {
  return (TABLE_DECISIONS as readonly string[]).includes(mode);
}

/** The action under way, while it still allows something. */
export function unfinished(game: GameView): ActionSlot | null {
  const { turn } = game;
  if (!turn?.slot) return null;
  if (turn.freeAcquire) return turn.slot;
  return !turn.closed && hasOptionsIn(game, turn.slot) ? turn.slot : null;
}

/** The actions that can be opened right now: any unused one, or the one under way. */
export function openSlots(game: GameView): ActionSlot[] {
  const current = unfinished(game);
  return current
    ? [current]
    : optionsOf(game, 'pass').map(option => option.slot);
}

/** How many outsourcing orders the viewer could place or take back now. */
export function orderCount(game: GameView): number {
  return (
    optionsOf(game, 'order').length + optionsOf(game, 'cancelOrder').length
  );
}

/** The mode the table starts in by itself, before the player has touched anything. */
export function startingMode(game: GameView): Mode | null {
  if (game.you === null || game.awaited !== game.you) return null;
  const [decision] = game.pending;
  if (decision) return isTableDecision(decision.kind) ? decision.kind : null;
  return unfinished(game);
}

/** Whether the mode can be on in this state of the game. */
export function modeAllowed(game: GameView, mode: Mode): boolean {
  if (game.you === null || game.awaited !== game.you) return false;
  const [decision] = game.pending;
  if (decision) return decision.kind === mode;
  if (mode === 'orders') return orderCount(game) > 0;
  if (mode === 'opening') return optionsOf(game, 'openReport').length > 0;
  return !isTableDecision(mode) && openSlots(game).includes(mode);
}

/** Which moves a mode chooses among. */
export function wantedIn(game: GameView, mode: Mode): (action: Action) => boolean {
  if (mode === 'orders')
    return ({ kind }) => kind === 'order' || kind === 'cancelOrder';
  if (mode === 'opening') return ({ kind }) => kind === 'openReport';
  if (isTableDecision(mode)) return ({ kind }) => kind === mode;
  const kinds = game.turn?.freeAcquire
    ? ['acquire', 'buyDirect']
    : SLOT_KINDS[mode];
  return action =>
    kinds.includes(action.kind) ||
    (action.kind === 'pass' && action.slot === mode);
}

/** The moves a mode chooses among. */
export function playsIn(game: GameView, mode: Mode): GamePlay[] {
  return playsOf(game, wantedIn(game, mode));
}

/** Names one turn, action or decision, so that what was chosen in the last one is dropped. */
export function stageKey(game: GameView): string {
  const [decision] = game.pending;
  if (decision) return `${decision.kind}-${game.year}-${game.log.length}`;
  return `${game.year}-${game.turnNumber}-${game.turn?.playerIndex ?? 'none'}-${game.turn?.slot ?? 'none'}`;
}

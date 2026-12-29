import type { OnAction } from '#src/client/v3/options';
import type { Selection } from '#src/client/v3/select/useSelection';
import type { GameView } from '#src/v3/view';

/** Out of the mode, or from opening a report back to the ways to do 调研. */
export function leaveMode({ mode, enter, leave }: Selection): void {
  if (mode === 'opening') enter('research');
  else leave();
}

type Ways = { onStep?: () => void; onRestart?: () => void };

/** What the two buttons do from here; a way that leads nowhere is left out. */
export function waysBack(
  game: GameView,
  selection: Selection,
  onAction: OnAction
): Ways {
  const { back, chosen, toggle, leave, undoing } = selection;
  const steps = {
    card: () => toggle(chosen[chosen.length - 1]),
    mode: () => leaveMode(selection),
    move: () => {
      undoing();
      onAction({ kind: 'undo' });
    },
  };
  return {
    onStep: back ? steps[back] : undefined,
    onRestart: game.canRestart
      ? () => {
          leave();
          onAction({ kind: 'restart' });
        }
      : undefined,
  };
}

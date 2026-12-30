import { useState } from 'react';
import {
  completed,
  selectable,
  stillValid,
  toggled,
} from '#src/client/v3/select/matching';
import {
  isTableDecision,
  type Mode,
  modeAllowed,
  playsIn,
  stageKey,
  startingMode,
  unfinished,
} from '#src/client/v3/select/mode';
import type { GamePlay } from '#src/client/v3/select/plays';
import { undoneMode } from '#src/client/v3/select/undone';
import type { GameView } from '#src/v3/view';

type State = {
  stage: string;
  mode: Mode | null;
  chosen: string[];
  /** Whether the player opened the mode, rather than a move having left it on. */
  opened: boolean;
  /** The game as it was when the player asked to take the last move back. */
  undoing?: GameView;
};

export type Selection = {
  mode: Mode | null;
  plays: GamePlay[];
  chosen: string[];
  /** Cards that can be added to the chosen ones. */
  open: Set<string>;
  /** The moves the chosen cards make up. */
  complete: GamePlay[];
  enter: (mode: Mode) => void;
  leave: () => void;
  toggle: (cardId: string) => void;
  /** Puts these in place of everything chosen so far. */
  choose: (chosen: string[]) => void;
  /**
   * To call once a move is sent: lets go of its cards. The mode stays on for an action that
   * may go on; an outsourcing order is a thing of its own, so it ends there.
   */
  sent: () => void;
  /**
   * What 撤回上一步 does here: let go of the last card, leave the mode, or take back the
   * last move. Null when there is nothing to go back to.
   */
  back: 'card' | 'mode' | 'move' | null;
  /** To call once the last move is being taken back: its mode opens again after that. */
  undoing: () => void;
};

/** The state to go on from: what the player left, or what taking a move back leads to. */
function stateNow(game: GameView, state: State): State {
  const stage = stageKey(game);
  const undone = state.undoing ? undoneMode(state.undoing, game) : null;
  // Taking a move back can lead to a choice the game asks for; that choice comes first.
  const mode = undone && modeAllowed(game, undone) ? undone : null;
  if (mode) return { stage, mode, chosen: [], opened: false };
  return state.stage === stage
    ? state
    : { stage, mode: startingMode(game), chosen: [], opened: false };
}

function backFrom(
  game: GameView,
  mode: Mode | null,
  { opened }: State,
  chosen: string[]
): Selection['back'] {
  if (chosen.length > 0) return 'card';
  // A choice the game asks for cannot be left; the move that led to it can be taken back.
  if (mode && isTableDecision(mode)) return game.canUndo ? 'move' : null;
  // A mode the last move left on goes back to that move, not out of the mode.
  const leftOn = !opened && mode !== null && mode === unfinished(game);
  if (mode && !(leftOn && game.canUndo)) return 'mode';
  return game.canUndo ? 'move' : null;
}

/** What the viewer is choosing cards for, and which they have chosen. */
export function useSelection(game: GameView): Selection {
  const stage = stageKey(game);
  const [state, setState] = useState<State>({
    stage,
    mode: startingMode(game),
    chosen: [],
    opened: false,
  });
  const current = stateNow(game, state);
  const mode =
    current.mode && modeAllowed(game, current.mode) ? current.mode : null;
  const plays = mode ? playsIn(game, mode) : [];
  const chosen = stillValid(plays, current.chosen);
  const choose = (next: string[]): void =>
    setState({ stage, mode, chosen: next, opened: current.opened });
  return {
    mode,
    plays,
    chosen,
    open: selectable(plays, chosen),
    complete: completed(plays, chosen),
    enter: next =>
      setState({ stage, mode: next, chosen: [], opened: true }),
    leave: () => setState({ stage, mode: null, chosen: [], opened: false }),
    toggle: cardId => choose(toggled(chosen, cardId)),
    choose,
    sent: () =>
      setState({
        stage,
        mode: mode === 'orders' ? null : mode,
        chosen: [],
        opened: false,
      }),
    back: backFrom(game, mode, current, chosen),
    undoing: () => setState({ ...current, undoing: game }),
  };
}

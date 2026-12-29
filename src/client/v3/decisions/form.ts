import type { Ask, Send } from '#src/client/v3/actions/useAskTwice';
import type { Decision, DecisionKind } from '#src/v3/state';
import type { GameView } from '#src/v3/view';

/** What each decision form gets: the decision it answers and ways to answer it. */
export type DecisionProps<K extends DecisionKind> = {
  game: GameView;
  /** The viewer's seat, who is the one deciding. */
  me: number;
  decision: Extract<Decision, { kind: K }>;
  /** Answers at once. */
  send: Send;
  /** Answers after a second question. */
  ask: Ask;
};

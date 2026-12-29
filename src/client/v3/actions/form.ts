import type { Send } from '#src/client/v3/actions/useAskTwice';
import type { GameView } from '#src/v3/view';

export type FormProps = {
  game: GameView;
  /** The viewer's seat. */
  me: number;
  send: Send;
};

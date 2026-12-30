import { GameError } from '#src/server/errors';
import { refusalText } from '#src/v3/refusalText';

/** What to tell the player when the engine refuses a move. */
export function engineMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  return refusalText(message);
}

/** Runs an engine call and turns a refusal into one the player can read. */
export function refusing<T>(run: () => T): T {
  try {
    return run();
  } catch (error) {
    throw new GameError(engineMessage(error));
  }
}

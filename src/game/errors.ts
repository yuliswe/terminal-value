/** A move the rules do not allow. The message is shown to the player. */
export class GameError extends Error {}

export function ensure(condition: unknown, message: string): asserts condition {
  if (!condition) throw new GameError(message);
}

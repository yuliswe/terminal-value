import type { Mode } from '#src/client/v3/select/mode';
import type { GameView } from '#src/v3/view';

function ordersOf(game: GameView): string[] {
  const { holdings } = game.players[game.you ?? 0];
  return holdings.map(holding => JSON.stringify(holding.orders));
}

/**
 * What the move that was taken back was made in, so that the player can choose again
 * there; null when nothing has been taken back between the two states.
 */
export function undoneMode(was: GameView, now: GameView): Mode | null {
  if (now.log.length >= was.log.length) return null;
  const before = ordersOf(was);
  const after = ordersOf(now);
  // Only an order changes these and leaves the player with the same companies.
  const ordered =
    before.length === after.length &&
    before.some((orders, index) => orders !== after[index]);
  return ordered ? 'orders' : (was.turn?.slot ?? null);
}

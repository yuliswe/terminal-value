import type { GameView } from '#src/v3/view';

/** Players whose table has cards that can be chosen but is not the one on show. */
export function callingPlayers(
  game: GameView,
  viewed: number,
  open: Set<string>
): number[] {
  return game.players.flatMap((player, index) => {
    const cards = [
      ...player.hand,
      ...player.holdings.map(holding => holding.cardId),
    ];
    return index !== viewed && cards.some(cardId => open.has(cardId))
      ? [index]
      : [];
  });
}

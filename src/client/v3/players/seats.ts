import type { GameView } from '#src/v3/view';

/** Players in table order, starting with the viewer. */
export function seatOrder(game: GameView): number[] {
  const first = game.you ?? 0;
  return game.players.map(
    (_, offset) => (first + offset) % game.players.length
  );
}

/** How a player is called in a heading: the viewer is 你. */
export function calledName(game: GameView, playerIndex: number): string {
  return playerIndex === game.you ? '你' : game.players[playerIndex].name;
}

/** Whose this is, with the space a name that is not 你 needs before 的. */
export function ownerText(game: GameView, playerIndex: number): string {
  const name = calledName(game, playerIndex);
  return playerIndex === game.you ? `${name}的` : `${name} 的`;
}

import { type ScoreRows, scoreRows } from '#src/client/v3/score/score';
import { interestDue, totalCashFlow } from '#src/v3/rules';
import type { GameView } from '#src/v3/view';

/** Every player's score when the current turn began, to compare with what it is now. */
export type TurnStart = {
  /** Which turn of the game this was. */
  key: string;
  players: {
    total: number;
    rows: ScoreRows;
    /** Cash in hand, which is no part of the score. */
    cash: number;
    /** What all companies yield a year, and the interest due a year. Neither is in the score. */
    cashFlow: number;
    interest: number;
  }[];
};

function turnKey(game: GameView): string {
  const seat = game.turn?.playerIndex ?? 'none';
  return `${game.year}-${game.turnNumber}-${seat}`;
}

/**
 * What to remember once `game` has arrived. The scores are taken from the first state of
 * a turn; a browser that joins in the middle of one has nothing to compare with.
 */
export function nextTurnStart(
  previous: TurnStart | null,
  game: GameView | null
): TurnStart | null {
  if (!game?.turn) return null;
  const key = turnKey(game);
  if (previous?.key === key) return previous;
  if (game.turn.slot !== null) return null;
  return {
    key,
    players: game.scores.map(line => ({
      total: line.total,
      rows: scoreRows(game, line),
      cash: line.cash,
      cashFlow: totalCashFlow(game.players[line.playerIndex]),
      interest: interestDue(game, game.players[line.playerIndex]),
    })),
  };
}

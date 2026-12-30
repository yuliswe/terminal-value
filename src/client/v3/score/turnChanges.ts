import { type ScoreRows, scoreRows } from '#src/client/v3/score/score';
import type { TurnStart } from '#src/client/v3/score/turnStart';
import { interestDue, scoreOf, totalCashFlow } from '#src/v3/rules';
import type { ScoreLine } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

export type TurnChanges = {
  before: number;
  /** The player's score line as it is now. */
  line: ScoreLine;
  /** The score rows that changed, in the order of the score sheet. */
  rows: { row: keyof ScoreRows; change: number }[];
  /** Changes that the score does not show. */
  cash: number;
  cashFlow: number;
  interest: number;
};

/** What the turn has done for the player so far. */
export function turnChanges(
  game: GameView,
  me: number,
  start: TurnStart
): TurnChanges {
  const was = start.players[me];
  const line = scoreOf(game, me);
  const now = scoreRows(game, line);
  const seat = game.players[me];
  return {
    before: was.total,
    line,
    rows: (Object.keys(now) as (keyof ScoreRows)[])
      .map(row => ({ row, change: now[row] - was.rows[row] }))
      .filter(({ change }) => change !== 0),
    cash: line.cash - was.cash,
    cashFlow: totalCashFlow(seat) - was.cashFlow,
    interest: interestDue(game, seat) - was.interest,
  };
}

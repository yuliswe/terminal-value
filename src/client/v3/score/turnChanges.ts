import { milestonesToEnd } from '#src/client/v3/board/Milestones';
import { type ScoreRows, scoreRows } from '#src/client/v3/score/score';
import type { TurnStart } from '#src/client/v3/score/turnStart';
import { interestDue, scoreOf, totalCashFlow } from '#src/v3/rules';
import type { MilestoneId, ScoreLine } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

export type TurnChanges = {
  before: number;
  /** The player's score line as it will be, with the milestone they are about to take. */
  line: ScoreLine;
  /** The score rows that changed, in the order of the score sheet. */
  rows: { row: keyof ScoreRows; change: number }[];
  /** Changes that the score does not show yet. */
  cashFlow: number;
  interest: number;
};

/** The table with the milestone taken; the one that ends the game also changes the scoring. */
function withClaim(game: GameView, me: number, claim: MilestoneId): GameView {
  const milestones = [...game.players[me].milestones, claim];
  return {
    ...game,
    players: game.players.map((player, index) =>
      index === me ? { ...player, milestones } : player
    ),
    trigger:
      game.trigger ?? (milestones.length >= milestonesToEnd(game) ? me : null),
  };
}

/** What the turn has done for the player, if they end it by taking `claim`. */
export function turnChanges(
  game: GameView,
  me: number,
  start: TurnStart,
  claim?: MilestoneId
): TurnChanges {
  const then = claim ? withClaim(game, me, claim) : game;
  const was = start.players[me];
  const line = scoreOf(then, me);
  const now = scoreRows(then, line);
  const seat = game.players[me];
  return {
    before: was.total,
    line,
    rows: (Object.keys(now) as (keyof ScoreRows)[])
      .map(row => ({ row, change: now[row] - was.rows[row] }))
      .filter(({ change }) => change !== 0),
    cashFlow: totalCashFlow(seat) - was.cashFlow,
    interest: interestDue(game, seat) - was.interest,
  };
}

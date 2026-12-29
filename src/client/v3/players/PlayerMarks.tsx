import { Help } from '#src/client/help/Help';
import { reportAbout } from '#src/client/v3/reports';
import { P } from '#src/v3/data/params';
import { stakedBy } from '#src/v3/reports';
import type { GameView } from '#src/v3/view';

/** Money on open reports and past reorganizations, each only while there is any. */
export function PlayerMarks({
  game,
  playerIndex,
}: {
  game: GameView;
  playerIndex: number;
}) {
  const { name, reorgs } = game.players[playerIndex];
  const report = game.reports.find(({ stakes }) =>
    stakes.some(stake => stake.playerIndex === playerIndex)
  );
  return (
    <>
      {report && (
        <Help
          topic='report'
          className='mark-chip staked'
          about={reportAbout(game, report)}
        >
          押 {stakedBy(game.reports, playerIndex)}
        </Help>
      )}
      {reorgs > 0 && (
        <Help
          topic='reorg'
          className='mark-chip reorgs'
          detail={[
            `${name} 有 ${reorgs} 个破产重组标记，终局 −${reorgs * P.REORG_PTS} 分。`,
          ]}
        >
          重组 ×{reorgs}
        </Help>
      )}
    </>
  );
}

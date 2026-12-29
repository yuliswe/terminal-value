import { Help } from '#src/client/help/Help';
import { classes } from '#src/client/v3/labels';
import { ARROWS, reportAbout } from '#src/client/v3/reports';
import { pooled } from '#src/v3/reports';
import type { Industry } from '#src/v3/types';
import type { GameView, ReportView } from '#src/v3/view';

/** One badge and the gap before it. */
const PLACE = 38;

/** A small face-down card: which way it bets and the money on it. */
function Badge({ game, report }: { game: GameView; report: ReportView }) {
  return (
    <Help
      topic='report'
      className={classes('report-badge', report.direction)}
      about={reportAbout(game, report)}
    >
      <span>{ARROWS[report.direction]}</span>
      {pooled(report)}
    </Help>
  );
}

/** How many badges the fullest row has; every row leaves that much room. */
function widestRow({ reports }: GameView): number {
  return Math.max(
    0,
    ...reports.map(
      ({ industry }) => reports.filter(other => other.industry === industry).length
    )
  );
}

/**
 * The open reports on an industry, at the end of its row. The other rows keep the same
 * room free, so the cells of all six stay in line.
 */
export function ReportBadges({
  game,
  industry,
}: {
  game: GameView;
  industry: Industry;
}) {
  if (game.reports.length === 0) return null;
  return (
    <span className='report-badges' style={{ width: PLACE * widestRow(game) }}>
      {game.reports
        .filter(report => report.industry === industry)
        .map(report => (
          <Badge key={report.direction} game={game} report={report} />
        ))}
    </span>
  );
}

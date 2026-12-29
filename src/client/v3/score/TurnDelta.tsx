import { Help } from '#src/client/help/Help';
import { plain, signed } from '#src/client/v3/labels';
import { rowName, scoreDetail } from '#src/client/v3/score/score';
import { type TurnChanges, turnChanges } from '#src/client/v3/score/turnChanges';
import type { TurnStart } from '#src/client/v3/score/turnStart';
import type { MilestoneId } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

function deltaClass(delta: number): string {
  if (delta > 0) return 'up';
  return delta < 0 ? 'down' : '';
}

function RowChanges({ line, rows }: TurnChanges) {
  return (
    <div className='turn-delta-rows'>
      {rows.map(({ row, change }) => (
        <span key={row}>
          {rowName(row, line)}{' '}
          <b className={deltaClass(change)}>{signed(change)}</b>
        </span>
      ))}
    </div>
  );
}

/** What will bring or cost cash in the years to come. More interest is the bad direction. */
function NotScoredYet({ cashFlow, interest }: TurnChanges) {
  if (cashFlow === 0 && interest === 0) return null;
  return (
    <div className='turn-delta-rows not-scored'>
      <span>还没算进分数：</span>
      {cashFlow !== 0 && (
        <span>
          <Help topic='cashFlow'>每年现金流</Help>{' '}
          <b className={deltaClass(cashFlow)}>{signed(cashFlow)}</b>
        </span>
      )}
      {interest !== 0 && (
        <span>
          <Help topic='debt'>每年利息</Help>{' '}
          <b className={deltaClass(-interest)}>{signed(interest)}</b>
        </span>
      )}
    </div>
  );
}

function otherChanges(game: GameView, me: number, start: TurnStart): string[] {
  return game.scores
    .filter(line => line.playerIndex !== me)
    .map(({ playerIndex, total }) => ({
      name: game.players[playerIndex].name,
      delta: total - start.players[playerIndex].total,
    }))
    .filter(({ delta }) => delta !== 0)
    .map(({ name, delta }) => `${name} ${signed(delta)}`);
}

/** What this turn has done to the scores so far, shown before it is ended. */
export function TurnDelta({
  game,
  me,
  start,
  claim,
}: {
  game: GameView;
  me: number;
  start: TurnStart;
  /** The milestone chosen to be taken with the end of the turn. */
  claim?: MilestoneId;
}) {
  const changes = turnChanges(game, me, start, claim);
  const { before, line } = changes;
  const delta = line.total - before;
  const others = otherChanges(game, me, start);
  return (
    <div className='turn-delta'>
      <div className='turn-delta-head'>
        <Help topic='scoreTrack' detail={scoreDetail(game, game.scores[me])}>
          这个回合对你分数的影响
        </Help>
        ：
        <b>
          {plain(before)} → {plain(line.total)}
        </b>{' '}
        <b className={deltaClass(delta)}>
          {delta === 0 ? '没有变化' : signed(delta)}
        </b>
      </div>
      <RowChanges {...changes} />
      <NotScoredYet {...changes} />
      {others.length > 0 && (
        <div className='small-text muted'>
          别人的分数也变了：{others.join('，')}
        </div>
      )}
    </div>
  );
}

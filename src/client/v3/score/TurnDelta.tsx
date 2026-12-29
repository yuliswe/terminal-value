import { Help } from '#src/client/help/Help';
import { plain, signed } from '#src/client/v3/labels';
import {
  rowName,
  type ScoreRows,
  scoreDetail,
  scoreRows,
} from '#src/client/v3/score/score';
import type { TurnStart } from '#src/client/v3/score/turnStart';
import type { GameView } from '#src/v3/view';

function deltaClass(delta: number): string {
  if (delta > 0) return 'up';
  return delta < 0 ? 'down' : '';
}

function RowChanges({
  game,
  me,
  start,
}: {
  game: GameView;
  me: number;
  start: TurnStart;
}) {
  const line = game.scores[me];
  const now = scoreRows(game, line);
  const was = start.players[me].rows;
  const changed = (Object.keys(now) as (keyof ScoreRows)[]).filter(
    row => now[row] !== was[row]
  );
  return (
    <div className='turn-delta-rows'>
      {changed.map(row => (
        <span key={row}>
          {rowName(row, line)}{' '}
          <b className={deltaClass(now[row] - was[row])}>
            {signed(now[row] - was[row])}
          </b>
        </span>
      ))}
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
}: {
  game: GameView;
  me: number;
  start: TurnStart;
}) {
  const line = game.scores[me];
  const before = start.players[me].total;
  const delta = line.total - before;
  const others = otherChanges(game, me, start);
  return (
    <div className='turn-delta'>
      <div className='turn-delta-head'>
        <Help topic='scoreTrack' detail={scoreDetail(game, line)}>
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
      <RowChanges game={game} me={me} start={start} />
      {others.length > 0 && (
        <div className='small-text muted'>
          别人的分数也变了：{others.join('，')}
        </div>
      )}
    </div>
  );
}

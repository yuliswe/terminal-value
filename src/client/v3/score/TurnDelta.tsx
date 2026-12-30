import { Help } from '#src/client/help/Help';
import { plain, signed } from '#src/client/v3/labels';
import { rowName, scoreAbout } from '#src/client/v3/score/score';
import { type TurnChanges, turnChanges } from '#src/client/v3/score/turnChanges';
import type { TurnStart } from '#src/client/v3/score/turnStart';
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

/**
 * The cash that came in or went out, and what will bring or cost cash in the years to come.
 * None of it is in the total. More interest is the bad direction.
 */
function NotScoredYet({ cash, cashFlow, interest }: TurnChanges) {
  if (cash === 0 && cashFlow === 0 && interest === 0) return null;
  return (
    <div className='turn-delta-rows not-scored'>
      <span>还没算进分数：</span>
      {cash !== 0 && (
        <span>
          <Help topic='cash'>现金</Help>{' '}
          <b className={deltaClass(cash)}>{signed(cash)}</b>
        </span>
      )}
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
}: {
  game: GameView;
  me: number;
  start: TurnStart;
}) {
  const changes = turnChanges(game, me, start);
  const { before, line } = changes;
  const delta = line.total - before;
  const others = otherChanges(game, me, start);
  return (
    <div className='turn-delta'>
      <div className='turn-delta-head'>
        <Help topic='scoreTrack' about={scoreAbout(game, game.scores[me])}>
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

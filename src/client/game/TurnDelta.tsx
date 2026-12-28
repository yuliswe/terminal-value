import { signed } from '#src/client/game/labels';
import {
  declineNote,
  liveScores,
  scoreDetail,
  scoreRows,
  settledValue,
  valueRowName,
} from '#src/client/game/ScoreTrack';
import { Help } from '#src/client/help/Help';
import { cardName } from '#src/game/cards';
import type { GameView, ScoreLine } from '#src/game/types';

type Change = { label: string; delta: number };

function rowChanges(args: {
  before: ScoreLine;
  now: ScoreLine;
  valueRow: string;
}): Change[] {
  const { before, now, valueRow } = args;
  const was = scoreRows(before);
  const is = scoreRows(now);
  return [
    { label: '① 现金', delta: is.cash - was.cash },
    { label: `② ${valueRow}`, delta: is.value - was.value },
    { label: '③ 债务与稀释', delta: is.penalty - was.penalty },
    { label: '④ 里程碑', delta: is.milestones - was.milestones },
  ].filter(change => change.delta !== 0);
}

/**
 * A company bought this turn counts at what was paid for it until the year
 * ends. This says what it will count for after that.
 */
function purchaseLines(args: {
  game: GameView;
  me: number;
  before: ScoreLine;
}): string[] {
  const { game, me, before } = args;
  const player = game.players[me];
  const owned = before.companies.map(company => company.cardId);
  return player.holdings
    .filter(holding => holding.isNew && !owned.includes(holding.cardId))
    .map(holding => {
      const name = cardName(holding.cardId);
      const paid = `新买的${name}现在按你付出的 ${holding.paid} 现金记分。`;
      if (game.trigger !== null) return `${paid}终局已经触发，它就按这个数算。`;
      const later = settledValue({
        holding,
        seat: player,
        multiples: game.multiples,
      });
      const sum =
        later.cashFlow > 0
          ? `现金流 ${later.cashFlow} × ${later.multiple} = ${later.value}`
          : `现金流 ${later.cashFlow}，记 0`;
      return `${paid}过了今年的财年结算，改按${valueRowName(player)}算：${sum}，比现在 ${signed(later.value - holding.paid)}。${declineNote(holding)}`;
    });
}

function otherChanges(
  game: GameView,
  me: number,
  before: ScoreLine[]
): string[] {
  return liveScores(game)
    .filter(line => line.playerIndex !== me)
    .map(line => ({
      name: game.players[line.playerIndex].name,
      delta: line.total - before[line.playerIndex].total,
    }))
    .filter(change => change.delta !== 0)
    .map(change => `${change.name} ${signed(change.delta)}`);
}

function deltaClass(delta: number): string {
  if (delta > 0) return 'up';
  return delta < 0 ? 'down' : '';
}

/** What this turn has done to the scores so far, shown before it is confirmed. */
export function TurnDelta({ game, me }: { game: GameView; me: number }) {
  const before = game.turn.scoresBefore;
  if (!before) return null;
  const now = liveScores(game)[me];
  const delta = now.total - before[me].total;
  const rows = rowChanges({
    before: before[me],
    now,
    valueRow: valueRowName(game.players[me]),
  });
  const purchases = purchaseLines({ game, me, before: before[me] });
  const others = otherChanges(game, me, before);

  return (
    <div className='turn-delta'>
      <div className='turn-delta-head'>
        <Help topic='scoreTrack' detail={scoreDetail(game, now)}>
          这一回合对你分数的影响
        </Help>
        ：
        <b>
          {before[me].total} → {now.total}
        </b>{' '}
        <b className={deltaClass(delta)}>
          {delta === 0 ? '没有变化' : signed(delta)}
        </b>
      </div>
      {rows.length > 0 && (
        <div className='turn-delta-rows'>
          {rows.map(row => (
            <span key={row.label}>
              {row.label}{' '}
              <b className={deltaClass(row.delta)}>{signed(row.delta)}</b>
            </span>
          ))}
        </div>
      )}
      {purchases.map(line => (
        <div className='small-text' key={line}>
          {line}
        </div>
      ))}
      {others.length > 0 && (
        <div className='small-text muted'>
          别人的分数也变了：{others.join('，')}
        </div>
      )}
    </div>
  );
}

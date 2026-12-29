import { useEffect, useRef } from 'react';
import { Help } from '#src/client/help/Help';
import { SETTLEMENT_STEPS } from '#src/client/help/settlementSteps';
import { PLAYER_COLORS } from '#src/client/v3/labels';
import type { LogEntry } from '#src/v3/state';
import type { GameView } from '#src/v3/view';

const SHOWN = 120;

/** How the settlement's log lines begin, and which step wrote them. */
const STEP_OF: [start: string, step: number][] = [
  ['存款利息', 1],
  ['付外购费', 2],
  ['自由现金流', 3],
  ['给', 4],
  ['付利息', 5],
  ['翻定理念', 9],
];

function stepDetail(entry: LogEntry): string[] | null {
  if (entry.kind !== 'settlement') return null;
  const found = STEP_OF.find(([start]) => entry.text.startsWith(start));
  if (!found) return null;
  const step = SETTLEMENT_STEPS[found[1] - 1];
  return [`第 ${found[1]} 步 · ${step.name}（${step.english}）：${step.text}`];
}

function EntryText({ entry }: { entry: LogEntry }) {
  const detail = stepDetail(entry);
  if (!detail) return <>{entry.text}</>;
  return (
    <Help topic='settlement' detail={detail}>
      {entry.text}
    </Help>
  );
}

function EntryPlayer({ game, entry }: { game: GameView; entry: LogEntry }) {
  if (entry.playerIndex === null) return null;
  return (
    <b style={{ color: PLAYER_COLORS[entry.playerIndex] }}>
      {game.players[entry.playerIndex].name}{' '}
    </b>
  );
}

export function LogPanel({ game }: { game: GameView }) {
  const { log } = game;
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [log.length]);

  return (
    <aside className='log'>
      <h3 className='log-head'>
        记录
        <Help topic='index' className='rules-link'>
          规则说明
        </Help>
      </h3>
      <div className='log-list'>
        {log.slice(-SHOWN).map((entry, index) => (
          // Counted from the start of the log, so an old line keeps its key
          // and only a new line is drawn fresh.
          <div
            className={`log-entry ${entry.kind}`}
            key={Math.max(0, log.length - SHOWN) + index}
          >
            <span className='muted'>第 {entry.year} 年</span>{' '}
            <EntryPlayer game={game} entry={entry} />
            <EntryText entry={entry} />
          </div>
        ))}
        <div ref={end} />
      </div>
    </aside>
  );
}

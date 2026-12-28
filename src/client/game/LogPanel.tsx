import { useEffect, useRef } from 'react';
import { Help } from '#src/client/help/Help';
import { SETTLEMENT_STEPS } from '#src/game/data/settlementSteps';
import type { LogEntry } from '#src/game/types';

const SHOWN = 80;
const STEP_MARKS = '①②③④⑤⑥⑦⑧⑨';

/** A settlement line starts with its step number; clicking it explains the step. */
function EntryText({ entry }: { entry: LogEntry }) {
  const step =
    entry.kind === 'settlement' ? STEP_MARKS.indexOf(entry.text.charAt(0)) : -1;
  if (step < 0 || entry.text === '') return <>{entry.text}</>;
  const spec = SETTLEMENT_STEPS[step];
  // Only the step's name is the link, so a long line still wraps like text.
  const colon = entry.text.indexOf('：');
  const head = colon < 0 ? entry.text : entry.text.slice(0, colon);
  return (
    <>
      <Help
        topic='settlement'
        detail={[
          `第 ${step + 1} 步 · ${spec.name}（${spec.english}）：${spec.text}`,
        ]}
      >
        {head}
      </Help>
      {entry.text.slice(head.length)}
    </>
  );
}

export function LogPanel({ log }: { log: LogEntry[] }) {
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
            <EntryText entry={entry} />
          </div>
        ))}
        <div ref={end} />
      </div>
    </aside>
  );
}

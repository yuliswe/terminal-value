import { useEffect, useRef } from 'react';
import type { LogEntry } from '#src/game/types';

const SHOWN = 80;

export function LogPanel({ log }: { log: LogEntry[] }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [log.length]);

  return (
    <aside className='log'>
      <h3>记录</h3>
      <div className='log-list'>
        {log.slice(-SHOWN).map((entry, index) => (
          <div
            className={`log-entry ${entry.kind}`}
            key={`${log.length}-${index}`}
          >
            <span className='muted'>第 {entry.year} 年</span> {entry.text}
          </div>
        ))}
        <div ref={end} />
      </div>
    </aside>
  );
}

import { useEffect, useRef, useState } from 'react';
import type { About } from '#src/client/help/about';
import { Help } from '#src/client/help/Help';
import { SETTLEMENT_STEPS } from '#src/client/help/settlementSteps';
import { Modal } from '#src/client/Modal';
import { PLAYER_COLORS } from '#src/client/v3/labels';
import type { LogEntry } from '#src/v3/state';
import type { GameView } from '#src/v3/view';

/** Lines kept in the side column; only the last few of them have room. */
const SHOWN = 40;

/** How the line of a report turned over begins; that comes before the first step. */
const REVEAL = '翻开';

/** How the settlement's log lines begin, and which step wrote them. */
const STEP_OF: [start: string, step: number][] = [
  ['付外购费', 1],
  ['自由现金流', 2],
  ['分红', 2],
  ['浮存金', 2],
  ['给', 3],
  ['付利息', 4],
  ['翻定理念', 8],
];

function stepAbout(entry: LogEntry): About | null {
  if (entry.kind !== 'settlement') return null;
  const found = STEP_OF.find(([start]) => entry.text.startsWith(start));
  if (!found) return null;
  const step = SETTLEMENT_STEPS[found[1] - 1];
  return {
    title: step.name,
    english: step.english,
    kind: `财年结算 · 第 ${found[1]} 步`,
    explain: [step.text],
  };
}

/** A report turned over: whose card it was opens the rule, what came of it is only text. */
function RevealText({ text }: { text: string }) {
  const end = text.indexOf('：');
  return (
    <>
      <Help topic='report'>{text.slice(0, end)}</Help>
      {text.slice(end)}
    </>
  );
}

function EntryText({ entry }: { entry: LogEntry }) {
  if (entry.kind === 'settlement' && entry.text.startsWith(REVEAL))
    return <RevealText text={entry.text} />;
  const about = stepAbout(entry);
  if (!about) return <>{entry.text}</>;
  return (
    <Help topic='settlement' about={about}>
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

function Lines({
  game,
  count,
  explained,
}: {
  game: GameView;
  /** How many of the newest lines to show. */
  count: number;
  /** Whether a settlement line opens the step that wrote it. */
  explained?: boolean;
}) {
  const { log } = game;
  return (
    <>
      {log.slice(-count).map((entry, index) => (
        // Counted from the start of the log, so an old line keeps its key
        // and only a new line is drawn fresh.
        <div
          className={`log-entry ${entry.kind}`}
          key={Math.max(0, log.length - count) + index}
        >
          <span className='muted'>第 {entry.year} 年</span>{' '}
          <EntryPlayer game={game} entry={entry} />
          {explained ? <EntryText entry={entry} /> : entry.text}
        </div>
      ))}
    </>
  );
}

/** The whole log, opened at its newest line. */
function FullLog({ game, onClose }: { game: GameView; onClose: () => void }) {
  const list = useRef<HTMLDivElement>(null);
  const { length } = game.log;
  useEffect(() => {
    list.current?.scrollTo(0, list.current.scrollHeight);
  }, [length]);
  return (
    <Modal className='log-modal' label='记录' bar={<h2>记录</h2>} onClose={onClose}>
      <div className='modal-body' ref={list}>
        <Lines game={game} count={length} explained />
      </div>
    </Modal>
  );
}

/** The newest lines of the log. A tap opens all of it. */
export function LogPanel({ game }: { game: GameView }) {
  const [open, setOpen] = useState(false);
  return (
    <section className='box log' onClick={() => setOpen(true)}>
      <div className='log-head'>
        <button className='log-open'>记录</button>
        <Help topic='index' className='rules-link'>
          规则说明
        </Help>
      </div>
      <div className='log-list'>
        <Lines game={game} count={SHOWN} />
      </div>
      {open && <FullLog game={game} onClose={() => setOpen(false)} />}
    </section>
  );
}

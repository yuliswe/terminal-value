import type { CSSProperties, ReactNode } from 'react';
import { type HelpTarget, useHelp } from '#src/client/help/HelpProvider';
import { HELP } from '#src/client/help/topics';

function hintFor(target: HelpTarget): string {
  return target === 'index'
    ? '点开看全部规则'
    : `点开看「${HELP[target].title}」的说明`;
}

/**
 * Wraps a word or number on the screen. Clicking it opens the rule behind it.
 * The click stops here, so it never also triggers the card or row around it.
 */
export function Help({
  topic,
  title,
  detail,
  className,
  style,
  children,
}: {
  topic: HelpTarget;
  /** A heading for this particular spot, in place of the topic's own. */
  title?: string;
  /** Lines about this particular spot, shown above the general rule. */
  detail?: string[];
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  const open = useHelp();
  return (
    <button
      type='button'
      className={className ? `help ${className}` : 'help'}
      style={style}
      title={hintFor(topic)}
      onClick={event => {
        event.stopPropagation();
        open(topic, detail, title);
      }}
    >
      {children}
    </button>
  );
}

/** A small round question mark, for headings and rows that have no word to click. */
export function HelpMark({
  topic,
  detail,
}: {
  topic: HelpTarget;
  detail?: string[];
}) {
  return (
    <Help topic={topic} detail={detail} className='help-mark'>
      ?
    </Help>
  );
}

import type { CSSProperties, ReactNode } from 'react';
import type { About } from '#src/client/help/about';
import { type HelpTarget, useHelp } from '#src/client/help/HelpProvider';
import { HELP } from '#src/client/help/topics';

function hintFor(target: HelpTarget, about?: About): string {
  return target === 'index'
    ? '点开看全部规则'
    : `点开看「${about?.title ?? HELP[target].title}」的说明`;
}

/**
 * Wraps a word or number on the screen. Clicking it opens the rule behind it, or with
 * `about` an explanation of this very thing, with the rule folded away below.
 * The click stops here, so it never also triggers the card or row around it.
 */
export function Help({
  topic,
  about,
  detail,
  className,
  style,
  children,
}: {
  topic: HelpTarget;
  /** Given when this is one named thing or one figure, not a word for the rule itself. */
  about?: About;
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
      title={hintFor(topic, about)}
      onClick={event => {
        event.stopPropagation();
        open(topic, { detail, about });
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

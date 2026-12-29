import type { ReactNode } from 'react';
import { HelpMark } from '#src/client/help/Help';
import type { HelpTopicId } from '#src/client/help/topics';

/** One tinted area of the main column: a heading line, then its cards, on as many lines as they need. */
export function Section({
  name,
  title,
  topic,
  note,
  children,
}: {
  /** The class the area is styled and found by. */
  name: 'market' | 'companies' | 'hand';
  title: string;
  /** What the question mark next to the title explains. */
  topic: HelpTopicId;
  /** What follows the question mark on the heading line. */
  note?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className={`area ${name}`}>
      <div className='area-head'>
        <h3>{title}</h3>
        <HelpMark topic={topic} />
        {note}
      </div>
      <div className='card-row'>{children}</div>
    </section>
  );
}

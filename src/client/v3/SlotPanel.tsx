import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

/** Free space kept between the panel and the edge of the screen. */
const MARGIN = 8;

/** Both borders of the panel, which its height includes. */
const BORDER = 4;

type Place = { side: 'above' | 'below'; room: number };

/** Below the bar while it fits there, or else on the side that has more room. */
function placeFor(bar: DOMRect, need: number, before: Place | null): Place {
  // A page that scrolls has all the room it needs further down.
  if (document.documentElement.classList.contains('table-page'))
    return { side: 'below', room: need + BORDER };
  const below = window.innerHeight - bar.bottom - MARGIN;
  const above = bar.top - MARGIN;
  // Once above it stays there, so it does not jump when a form gets shorter.
  const up = above > below && (need > below || before?.side === 'above');
  return up ? { side: 'above', room: above } : { side: 'below', room: below };
}

/**
 * A form hung on the action bar it stands in. It lies over the table instead of pushing the rows
 * apart, and scrolls inside when it is longer than the room there is.
 */
export function SlotPanel({ children }: { children?: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place | null>(null);

  useLayoutEffect(() => {
    const bar = panel.current?.closest('.action-bar');
    const inner = content.current;
    if (!bar || !inner) return undefined;
    const update = (): void =>
      setPlace(before => {
        const next = placeFor(
          bar.getBoundingClientRect(),
          inner.offsetHeight,
          before
        );
        const same = before?.side === next.side && before.room === next.room;
        return same ? before : next;
      });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(inner);
    observer.observe(bar);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div
      ref={panel}
      className={`slot-panel ${place?.side ?? 'below'}`}
      style={{ maxHeight: place?.room ?? 0 }}
    >
      <div ref={content} className='controls'>
        {children}
      </div>
    </div>
  );
}

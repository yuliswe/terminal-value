import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

/** Free space kept between the panel and the edge of the screen. */
const MARGIN = 8;

type Side = 'above' | 'below';

/**
 * Below the bar, unless only the space above it can show the whole panel at once. Below, a
 * panel longer than the screen makes the page longer; above, the page would cut it off.
 * It keeps its side while it is open, so it does not jump when a form changes length.
 */
function sideFor(bar: DOMRect, need: number, before: Side | null): Side {
  if (document.documentElement.classList.contains('table-page')) return 'below';
  if (before === 'below') return 'below';
  if (before === 'above')
    return need <= bar.top + window.scrollY - MARGIN ? 'above' : 'below';
  const fitsBelow = need <= window.innerHeight - bar.bottom - MARGIN;
  return !fitsBelow && need <= bar.top - MARGIN ? 'above' : 'below';
}

/**
 * A form hung on the action bar it stands in. It lies over the table instead of pushing the
 * rows apart, and is always shown at its full length.
 */
export function SlotPanel({ children }: { children?: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<Side | null>(null);

  useLayoutEffect(() => {
    const box = panel.current;
    const bar = box?.closest('.action-bar');
    if (!bar || !box) return undefined;
    const update = (): void =>
      setSide(before =>
        sideFor(bar.getBoundingClientRect(), box.offsetHeight, before)
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    observer.observe(bar);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div ref={panel} className={`slot-panel ${side ?? 'below'}`}>
      <div className='controls'>{children}</div>
    </div>
  );
}

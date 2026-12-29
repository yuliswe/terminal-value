import { useEffect, useSyncExternalStore } from 'react';

/** From this width on, the side column stands beside the table. */
export const TWO_COLUMNS = 1100;

function wideQuery(): MediaQueryList {
  return window.matchMedia(`(min-width: ${TWO_COLUMNS}px)`);
}

function subscribe(changed: () => void): () => void {
  const query = wideQuery();
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
}

/** Whether this screen is too narrow for the two columns. Zooming does not change it. */
export function useNarrow(): boolean {
  return useSyncExternalStore(subscribe, () => !wideQuery().matches);
}

const ORDINARY = 'width=device-width, initial-scale=1';
/**
 * Lets the player zoom out until the whole table shows, and in without a limit. The last
 * part keeps Safari from shrinking the page by itself because the table is wider.
 */
const ZOOMABLE = `${ORDINARY}, minimum-scale=0.2, shrink-to-fit=no`;

/** On a narrow screen: the table keeps its natural size and the page scrolls and zooms. */
export function useTablePage(narrow: boolean): void {
  useEffect(() => {
    if (!narrow) return undefined;
    const meta = document.querySelector('meta[name="viewport"]');
    meta?.setAttribute('content', ZOOMABLE);
    document.documentElement.classList.add('table-page');
    return () => {
      meta?.setAttribute('content', ORDINARY);
      document.documentElement.classList.remove('table-page');
    };
  }, [narrow]);
}

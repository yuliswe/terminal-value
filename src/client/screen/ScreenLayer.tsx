import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { layerSpan } from '#src/client/screen/layerSpan';
import { useNarrow } from '#src/client/screen/narrow';

/** Space kept on both sides of a window that is wider than what the player sees. */
const MARGIN = 4;

function neededWidth(layer: HTMLElement): number {
  const dialog = layer.querySelector<HTMLElement>('[role="dialog"]');
  return dialog ? dialog.offsetWidth + 2 * MARGIN : 0;
}

/** Keeps `layer` over what the player sees. Its position follows; its scale is the page's. */
function follow(layer: HTMLElement, view: VisualViewport): () => void {
  let left: number | null = null;
  const place = (): void => {
    const { pageLeft, pageTop, width, height } = view;
    const span = layerSpan(
      { left: pageLeft, width },
      neededWidth(layer),
      document.getElementById('root')?.scrollWidth ?? width,
      left
    );
    ({ left } = span);
    Object.assign(layer.style, {
      left: `${span.left}px`,
      top: `${pageTop}px`,
      width: `${span.width}px`,
      height: `${height}px`,
    });
  };
  place();
  view.addEventListener('resize', place);
  view.addEventListener('scroll', place);
  window.addEventListener('scroll', place);
  return () => {
    view.removeEventListener('resize', place);
    view.removeEventListener('scroll', place);
    window.removeEventListener('scroll', place);
  };
}

/**
 * For windows, the floating button and messages. On a narrow screen the player moves about
 * a page larger than the screen, so these lie over the part that is in sight. They are
 * drawn at the page's scale and grow and shrink with the table.
 */
export function ScreenLayer({ children }: { children?: ReactNode }) {
  const narrow = useNarrow();
  const layer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const view = window.visualViewport;
    const element = layer.current;
    if (!narrow || !element || !view) return undefined;
    const stop = follow(element, view);
    return () => {
      stop();
      element.removeAttribute('style');
    };
  }, [narrow]);
  return createPortal(
    <div ref={layer} className={narrow ? 'screen-layer narrow' : 'screen-layer'}>
      {children}
    </div>,
    document.body
  );
}

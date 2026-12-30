import { type ReactNode, useEffect, useRef } from 'react';
import { ScreenLayer } from '#src/client/screen/ScreenLayer';

/** Open windows, the topmost last; Escape closes only that one. */
const openModals: symbol[] = [];

/** Closes the topmost window on Escape. */
export function useEscape(onClose: () => void): void {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const id = Symbol('modal');
    openModals.push(id);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && openModals.at(-1) === id) {
        event.stopImmediatePropagation();
        close.current?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      openModals.splice(openModals.indexOf(id), 1);
      window.removeEventListener('keydown', onKey);
    };
  }, []);
}

/** A window over the table, closed by its button, by Escape or by a tap beside it. */
export function Modal({
  className,
  labelledBy,
  label,
  bar,
  foot,
  onClose,
  children,
}: {
  className?: string;
  /** The id of the heading that names the window, or else its name. */
  labelledBy?: string;
  label?: string;
  /** What stands on the left of the close button. */
  bar?: ReactNode;
  foot?: ReactNode;
  onClose: () => void;
  children?: ReactNode;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEscape(onClose);
  useEffect(() => {
    // Without scrolling, which would move a page that is zoomed in.
    closeButton.current?.focus({ preventScroll: true });
  }, []);
  return (
    <ScreenLayer>
      <div
        className='modal-backdrop'
        onClick={event => {
          // The window can lie inside a card or a row that has a click of its own.
          event.stopPropagation();
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <div
          className={className ? `modal ${className}` : 'modal'}
          role='dialog'
          aria-modal='true'
          aria-label={label}
          aria-labelledby={labelledBy}
        >
          <div className={bar ? 'modal-bar' : 'modal-bar bare'}>
            {bar || <span />}
            <button
              ref={closeButton}
              className='small modal-close'
              onClick={onClose}
            >
              关闭
            </button>
          </div>
          {children}
          {foot}
        </div>
      </div>
    </ScreenLayer>
  );
}

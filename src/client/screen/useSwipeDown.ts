import { useEffect, useRef } from 'react';

/** Let go past this share of its height, the sheet closes; or on a quick flick. */
const FAR = 0.25;
const FLICK = 0.4;
const SETTLE_MS = 220;
/** A flick is judged by the last moments of the swipe. */
const RECENT_MS = 100;

type Point = { y: number; time: number };
type Drag = { x: number; from: number; recent: Point[]; moving: boolean };

/** Pixels a millisecond over the last moments, downwards. */
function speedOf(recent: Point[]): number {
  const [first] = recent;
  const last = recent[recent.length - 1];
  return (last.y - first.y) / Math.max(1, last.time - first.time);
}

/** Whether something under the finger can still scroll up, so the swipe is meant for it. */
function scrolledInside(target: EventTarget | null, sheet: HTMLElement): boolean {
  let element = target instanceof Element ? target : null;
  while (element && element !== sheet) {
    if (element.scrollTop > 0) return true;
    element = element.parentElement;
  }
  return false;
}

/** Whether a sheet let go here should close. The speed is that of the finger on the glass. */
export function closesAt(moved: number, speed: number, height: number): boolean {
  return moved > height * FAR || (moved > 0 && speed > FLICK);
}

function listen(sheet: HTMLElement, close: () => void): () => void {
  let drag: Drag | null = null;
  const y = (event: TouchEvent): number => event.touches[0].clientY;
  const moveTo = (distance: number, settle: boolean): void => {
    sheet.style.transition = settle ? `transform ${SETTLE_MS}ms ease-out` : 'none';
    sheet.style.transform = distance ? `translateY(${distance}px)` : '';
  };
  const start = (event: TouchEvent): void => {
    const single = event.touches.length === 1;
    if (!single && drag?.moving) moveTo(0, true);
    drag =
      single && !scrolledInside(event.target, sheet)
        ? {
            x: event.touches[0].clientX,
            from: y(event),
            recent: [{ y: y(event), time: event.timeStamp }],
            moving: false,
          }
        : null;
  };
  const move = (event: TouchEvent): void => {
    if (!drag) return;
    const now = y(event);
    if (!drag.moving && now <= drag.from) {
      // Going up first: this is a scroll and stays one.
      if (now < drag.from) drag = null;
      return;
    }
    const sideways = Math.abs(event.touches[0].clientX - drag.x);
    if (!drag.moving && sideways > now - drag.from) {
      // The player is panning a page that is zoomed in.
      drag = null;
      return;
    }
    event.preventDefault();
    const time = event.timeStamp;
    const recent = drag.recent.filter(point => time - point.time < RECENT_MS);
    drag = { ...drag, recent: [...recent, { y: now, time }], moving: true };
    moveTo(Math.max(0, now - drag.from), false);
  };
  const end = (event: TouchEvent): void => {
    const last = drag;
    drag = null;
    if (!last?.moving) return;
    const { from, recent } = last;
    const moved = recent[recent.length - 1].y - from;
    // A finger that rested before it was lifted has no speed left.
    const rested = event.timeStamp - recent[recent.length - 1].time > RECENT_MS;
    const scale = window.visualViewport?.scale ?? 1;
    const speed = rested ? 0 : speedOf(recent) * scale;
    if (!closesAt(moved, speed, sheet.offsetHeight)) {
      moveTo(0, true);
      return;
    }
    moveTo(sheet.offsetHeight, true);
    window.setTimeout(close, SETTLE_MS);
  };
  const cancel = (): void => {
    drag = null;
    moveTo(0, true);
  };
  sheet.addEventListener('touchstart', start, { passive: true });
  // Not passive: while the sheet is dragged, nothing else may scroll.
  sheet.addEventListener('touchmove', move, { passive: false });
  sheet.addEventListener('touchend', end);
  sheet.addEventListener('touchcancel', cancel);
  return () => {
    sheet.removeEventListener('touchstart', start);
    sheet.removeEventListener('touchmove', move);
    sheet.removeEventListener('touchend', end);
    sheet.removeEventListener('touchcancel', cancel);
  };
}

/** Lets a sheet follow the finger down and close, unless its content is being scrolled. */
export function useSwipeDown(onClose: () => void): { current: HTMLDivElement | null } {
  const sheet = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(
    () =>
      sheet.current
        ? listen(sheet.current, () => close.current?.())
        : undefined,
    []
  );
  return sheet;
}

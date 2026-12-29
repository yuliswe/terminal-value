import type { GameView } from '#src/v3/view';

/**
 * Moves cards across the screen when the game changes, so a player can see
 * where each one went. The game state itself changes at once; this only
 * animates the picture: a copy of the card flies from where it was to where
 * it is now, and a card that leaves the screen flies towards its new home.
 */

const FLY_MS = 520;
const LEAVE_MS = 460;
const PULSE_MS = 700;
const EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
/** Smaller moves than this are not worth a flight. */
const MOVE_THRESHOLD = 4;
const SMALL = 0.25;
const GOLD = 'rgba(242, 194, 48, 0.9)';

type Spot = { element: HTMLElement; rect: DOMRect };
type Snapshot = Map<string, Spot>;
type Before = { cards: Snapshot; game: GameView };

/** Numbers and markers that flash when they change. */
const WATCHED = [
  '.stat b',
  '.block-score',
  '.bar-cash b',
  '.year strong',
  '.flow',
  '.track-cell',
  '.disc',
  '.marker',
  '.step',
  '.tile-chip',
].join(', ');

/** For these, only the element that just switched on is worth a flash. */
const ON_CLASS: Record<string, string> = {
  'track-cell': 'here',
  step: 'full',
  disc: 'used',
};

let before: Before | null = null;
let signatures = new WeakMap<Element, string>();
let primed = false;
const flights = new Map<string, number>();
let flightCount = 0;

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function snapshotCards(): Snapshot {
  const spots: Snapshot = new Map();
  const cards = document.querySelectorAll<HTMLElement>('[data-card-id]');
  for (const element of cards) {
    const rect = element.getBoundingClientRect();
    const { cardId } = element.dataset;
    // A card that is not showing has no size.
    if (cardId && rect.width > 0) spots.set(cardId, { element, rect });
  }
  return spots;
}

function layer(): HTMLElement {
  const existing = document.querySelector<HTMLElement>('.flight-layer');
  if (existing) return existing;
  const created = document.createElement('div');
  created.className = 'flight-layer';
  document.body.append(created);
  return created;
}

/** A free-floating copy of a card, placed exactly over `rect`. */
function ghostAt(source: HTMLElement, rect: DOMRect): HTMLElement {
  // A card React has already removed is ours to reuse; a live one is copied.
  const ghost = source.isConnected
    ? (source.cloneNode(true) as HTMLElement)
    : source;
  ghost.removeAttribute('data-card-id');
  ghost.classList.add('ghost');
  Object.assign(ghost.style, {
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    visibility: 'visible',
  });
  layer().append(ghost);
  return ghost;
}

function centre(rect: DOMRect): { x: number; y: number } {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

/** The transform that puts something drawn at `to` over `from`. */
function offset(from: DOMRect, to: DOMRect, scale = 1): string {
  const start = centre(from);
  const end = centre(to);
  return `translate(${start.x - end.x}px, ${start.y - end.y}px) scale(${scale})`;
}

/** Where a named place on the screen is, or null when it is not showing. */
function anchor(name: string): DOMRect | null {
  const element = document.querySelector(`[data-anchor="${name}"]`);
  const rect = element?.getBoundingClientRect();
  if (rect && rect.width > 0) return rect;
  // On a narrow screen the players are behind the button in the corner.
  return name === 'side' ? null : anchor('side');
}

/** Shows the real card again once the copy that stood in for it has landed. */
function landOn(cardId: string, element: HTMLElement, ghost: HTMLElement) {
  const flight = ++flightCount;
  flights.set(cardId, flight);
  element.style.visibility = 'hidden';
  return () => {
    ghost.remove();
    if (flights.get(cardId) !== flight) return;
    flights.delete(cardId);
    element.style.visibility = '';
  };
}

function fly(cardId: string, from: DOMRect, to: Spot, startScale = 1): void {
  const ghost = ghostAt(to.element, to.rect);
  const done = landOn(cardId, to.element, ghost);
  const animation = ghost.animate(
    [
      {
        transform: offset(from, to.rect, startScale),
        opacity: startScale < 1 ? 0.3 : 1,
      },
      { transform: 'none', opacity: 1 },
    ],
    { duration: FLY_MS, easing: EASING }
  );
  animation.onfinish = done;
  animation.oncancel = done;
}

/** A card that only shifted within its row slides there in place. */
function slide(element: HTMLElement, from: DOMRect, to: DOMRect): void {
  element.animate([{ transform: offset(from, to) }, { transform: 'none' }], {
    duration: FLY_MS,
    easing: EASING,
  });
}

function leave(spot: Spot, to: DOMRect | null): void {
  const ghost = ghostAt(spot.element, spot.rect);
  const end = to ? offset(to, spot.rect, SMALL) : `scale(${SMALL})`;
  const animation = ghost.animate(
    [
      { transform: 'none', opacity: 1 },
      { transform: end, opacity: 0 },
    ],
    { duration: LEAVE_MS, easing: 'ease-in' }
  );
  const done = () => ghost.remove();
  animation.onfinish = done;
  animation.oncancel = done;
}

function holderOf(game: GameView, cardId: string): number {
  return game.players.findIndex(player =>
    player.holdings.some(holding => holding.cardId === cardId)
  );
}

/** The opponent whose hand grew, if a card left the market for a hand. */
function takerOf(was: GameView, now: GameView): number {
  return now.players.findIndex(
    (player, index) =>
      index !== now.you && player.handCount > was.players[index].handCount
  );
}

/** Whether the card is one the viewer has put face down as a report. */
function isReport({ reports }: GameView, cardId: string): boolean {
  return reports.some(report => report.cardId === cardId);
}

/** The place a card that is no longer on the screen has gone to. */
function destination(was: GameView, now: GameView, cardId: string): string {
  if (isReport(now, cardId)) return 'track';
  const holder = holderOf(now, cardId);
  if (holder >= 0) return `player-${holder}`;
  if (now.you !== null && now.players[now.you].hand.includes(cardId))
    return `hand-${now.you}`;
  const taker = takerOf(was, now);
  const taken = was.market.includes(cardId) && was.year === now.year;
  return taken && taker >= 0 ? `hand-${taker}` : 'discard';
}

/** The place a card that has just appeared on the screen came from. */
function origin(was: GameView, now: GameView, cardId: string): string {
  const holder = holderOf(now, cardId);
  const heldBefore = holderOf(was, cardId) >= 0;
  // An opponent's purchase comes out of their hidden hand.
  if (holder >= 0 && holder !== now.you && !heldBefore) return `hand-${holder}`;
  return isReport(was, cardId) ? 'track' : 'deck';
}

function moved(from: DOMRect, to: DOMRect): boolean {
  return (
    Math.abs(from.left - to.left) > MOVE_THRESHOLD ||
    Math.abs(from.top - to.top) > MOVE_THRESHOLD
  );
}

/** Starts the flights and returns the cards that are new on the screen. */
function flyCards(was: Before, now: GameView): Set<Element> {
  const after = snapshotCards();
  const fresh = new Set<Element>();
  for (const [cardId, spot] of after) {
    const old = was.cards.get(cardId);
    if (old) {
      if (!moved(old.rect, spot.rect)) continue;
      // The same element means the same row; a new one means a new place.
      if (old.element === spot.element)
        slide(spot.element, old.rect, spot.rect);
      else fly(cardId, old.rect, spot);
      continue;
    }
    fresh.add(spot.element);
    const from = anchor(origin(was.game, now, cardId));
    if (from) fly(cardId, from, spot, SMALL);
    else spot.element.animate([{ opacity: 0 }, { opacity: 1 }], FLY_MS);
  }
  for (const [cardId, spot] of was.cards) {
    if (after.has(cardId)) continue;
    leave(spot, anchor(destination(was.game, now, cardId)));
  }
  return fresh;
}

function switchedOn(element: Element): boolean {
  const kind = Object.keys(ON_CLASS).find(name =>
    element.classList.contains(name)
  );
  return !kind || element.classList.contains(ON_CLASS[kind]);
}

function flash(element: Element): void {
  element.animate(
    [
      { backgroundColor: GOLD, transform: 'scale(1.35)', offset: 0.25 },
      { transform: 'scale(1)' },
    ],
    { duration: PULSE_MS, easing: 'ease-out' }
  );
}

/** Flashes every watched number or marker whose text or state has changed. */
function flashChanges(freshCards: Set<Element>, animate: boolean): void {
  for (const element of document.querySelectorAll(WATCHED)) {
    if (element.closest('.flight-layer')) continue;
    const signature = `${element.className}|${element.textContent}`;
    const old = signatures.get(element);
    signatures.set(element, signature);
    if (!animate || old === signature || !switchedOn(element)) continue;
    const card = element.closest('[data-card-id]');
    // A new card flies in as a whole; its own numbers need no flash.
    if (old === undefined && card && freshCards.has(card)) continue;
    flash(element);
  }
}

/**
 * Takes the numbers on the screen as they are, without a flash: for when the table shows
 * something else although nothing in the game has changed.
 */
export function rememberNumbers(): void {
  flashChanges(new Set(), false);
}

/**
 * Call just before a new game state is put on the screen: remembers where
 * every card is now.
 */
export function captureBefore(game: GameView | null): void {
  before = game ? { cards: snapshotCards(), game } : null;
}

/** Call once the new state is on the screen: animates what changed. */
export function playMotion(game: GameView): void {
  const was = before;
  before = null;
  const animate = primed && was !== null && !reducedMotion();
  const fresh = animate ? flyCards(was, game) : new Set<Element>();
  flashChanges(fresh, animate);
  primed = true;
}

/** Forget everything, for when the player leaves the table. */
export function resetMotion(): void {
  before = null;
  primed = false;
  signatures = new WeakMap();
  document.querySelector('.flight-layer')?.remove();
}

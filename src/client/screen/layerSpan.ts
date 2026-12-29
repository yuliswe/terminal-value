/** A stretch of the page from left to right, in the page's own pixels. */
export type Span = { left: number; width: number };

/**
 * Where a layer lies across the page. It covers what the player sees. A window that is
 * wider than that keeps its width, and the layer moves only as far as it must: panning
 * then brings the hidden sides into view instead of carrying the window along.
 */
export function layerSpan(
  seen: Span,
  /** Width of the window on the layer, with its margin; 0 when there is none. */
  needed: number,
  pageWidth: number,
  before: number | null
): Span {
  if (needed <= seen.width) return seen;
  const centred = seen.left + (seen.width - needed) / 2;
  const covering = Math.min(
    seen.left,
    Math.max(seen.left + seen.width - needed, before ?? centred)
  );
  const onPage = Math.max(0, Math.min(pageWidth - needed, covering));
  return { left: onPage, width: needed };
}

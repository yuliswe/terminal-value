/** Tokens closer together than this share of the track, in percent, would overlap. */
const TOKEN_GAP = 7.5;

/**
 * Where each token sits along the track, in percent. Tokens that would lie over each
 * other are pushed apart just enough to be read, never past one another.
 */
export function tokenSpots(totals: number[], end: number): number[] {
  const spots = totals.map(
    total => (Math.max(0, Math.min(end, total)) / end) * 100
  );
  const order = totals
    .map((_, index) => index)
    .sort((a, b) => totals[a] - totals[b]);
  order.slice(1).forEach((index, place) => {
    spots[index] = Math.max(spots[index], spots[order[place]] + TOKEN_GAP);
  });
  let limit = 100;
  for (const index of [...order].reverse()) {
    spots[index] = Math.min(spots[index], limit);
    limit = spots[index] - TOKEN_GAP;
  }
  return spots;
}

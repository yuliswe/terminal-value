import { selectable } from '#src/client/v3/select/matching';
import { INDUSTRY_NAME } from '#src/v3/data/names';
import { P } from '#src/v3/data/params';
import { OPENING_NAME } from '#src/v3/reports';
import { INDUSTRIES } from '#src/v3/rules';
import type { ReportOpening } from '#src/v3/research';
import type { Industry } from '#src/v3/types';

/**
 * Opening a report takes a hand card and three answers about it. Each answer has an id of
 * its own, so it is chosen and matched with the legal moves exactly as a card is.
 */

type Claim = Pick<ReportOpening, 'direction' | 'industry' | 'stake'>;

/** One answer: a button in one of the three rows. */
export type ClaimChip = { id: string; label: string; industry?: Industry };
/** A row of answers of which one is chosen. */
export type ClaimRow = { name: string; chips: ClaimChip[] };

export const CLAIM_ROWS: ClaimRow[] = [
  {
    name: '方向',
    chips: (['short', 'long'] as const).map(direction => ({
      id: `direction-${direction}`,
      label: OPENING_NAME[direction],
    })),
  },
  {
    name: '行业',
    chips: INDUSTRIES.map(industry => ({
      id: `industry-${industry}`,
      label: INDUSTRY_NAME[industry],
      industry,
    })),
  },
  {
    name: '押',
    chips: P.STAKES.map(stake => ({ id: `stake-${stake}`, label: `${stake}` })),
  },
];

/** The ids of the three answers an opening gives. */
export function claimParts({ direction, industry, stake }: Claim): string[] {
  return [`direction-${direction}`, `industry-${industry}`, `stake-${stake}`];
}

/** What is chosen outside this row: a row holds one answer, so its own does not count. */
function outside(row: ClaimRow, chosen: string[]): string[] {
  return chosen.filter(id => !row.chips.some(chip => chip.id === id));
}

/** The answers of a row that still lead to a legal opening with what is chosen elsewhere. */
export function openChips(
  plays: { cards: string[] }[],
  chosen: string[],
  row: ClaimRow
): Set<string> {
  const open = selectable(plays, outside(row, chosen));
  return new Set(row.chips.map(({ id }) => id).filter(id => open.has(id)));
}

/** The choice after a tap on an answer: it takes the place of its row's, or is let go. */
export function withChip(
  chosen: string[],
  row: ClaimRow,
  chipId: string
): string[] {
  const others = outside(row, chosen);
  return chosen.includes(chipId) ? others : [...others, chipId];
}

import { classes, INDUSTRY_CLASS } from '#src/client/v3/labels';
import {
  CLAIM_ROWS,
  type ClaimRow,
  openChips,
  withChip,
} from '#src/client/v3/select/opening';
import type { Selection } from '#src/client/v3/select/useSelection';

function ChipRow({ row, selection }: { row: ClaimRow; selection: Selection }) {
  const { plays, chosen, choose } = selection;
  const open = openChips(plays, chosen, row);
  return (
    <div className='claim-row' role='group' aria-label={row.name}>
      <span className='claim-name'>{row.name}</span>
      {row.chips.map(({ id, label, industry }) => {
        const picked = chosen.includes(id);
        return (
          <button
            key={id}
            className={classes(
              'claim-chip',
              industry && INDUSTRY_CLASS[industry],
              picked && 'picked'
            )}
            aria-pressed={picked}
            disabled={!open.has(id)}
            onClick={() => choose(withChip(chosen, row, id))}
          >
            {picked && '✓ '}
            {label}
          </button>
        );
      })}
    </div>
  );
}

/** What the card to be put face down is said to be, and how much money goes on it. */
export function OpeningChips({ selection }: { selection: Selection }) {
  return (
    <div className='claim-rows'>
      {CLAIM_ROWS.map(row => (
        <ChipRow key={row.name} row={row} selection={selection} />
      ))}
    </div>
  );
}

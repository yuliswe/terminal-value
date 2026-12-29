import { Help } from '#src/client/help/Help';
import { growthAbout, reinvestAbout } from '#src/client/v3/cards/companyAbout';
import type { Owned } from '#src/client/v3/cards/companyDetail';
import { classes, plain } from '#src/client/v3/labels';
import { reinvestCost, trackLength } from '#src/v3/rules';
import type { CompanyCard } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

/** Cells on the track: 潜在市场 opens one more once its company is on the table. */
function cellCount(card: CompanyCard, owned?: Owned): number {
  return owned
    ? trackLength(owned.seat, owned.holding)
    : card.steps1 + card.steps2;
}

/** The growth track of a startup or growth card; mature and declining cards have none. */
export function GrowthTrack({
  card,
  owned,
}: {
  card: CompanyCard;
  owned?: Owned;
}) {
  if (card.steps1 === 0) return null;
  const walked = owned?.holding.growth ?? 0;
  const gates = [card.steps1, card.steps1 + card.steps2];
  const cells = Array.from(
    { length: cellCount(card, owned) },
    (_, index) => index + 1
  );
  return (
    <Help topic='growth' className='steps' about={growthAbout(card, owned)}>
      {cells.map(cell => (
        <span
          key={cell}
          className={classes(
            'step',
            cell <= walked && 'full',
            gates.includes(cell) && 'gate'
          )}
        >
          <b>+{card.gains[cell] - card.gains[cell - 1]}</b>
          <small>{plain(card.cashFlow + card.gains[cell])}</small>
        </span>
      ))}
    </Help>
  );
}

/** What the next cell costs: the printed price, or the live one for a company on the table. */
export function ReinvestCost({
  game,
  card,
  owned,
}: {
  game: GameView;
  card: CompanyCard;
  owned?: Owned;
}) {
  if (card.steps1 === 0) return null;
  if (owned && owned.holding.growth >= cellCount(card, owned)) return null;
  return (
    <Help
      topic='reinvest'
      className='reinvest'
      about={reinvestAbout(game, card, owned)}
    >
      {owned
        ? `下一格再投资 ${reinvestCost(game, owned.seat, owned.holding)}`
        : `每格再投资 ${card.reinvest}`}
    </Help>
  );
}

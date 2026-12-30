import { RATES, yearsLeft } from '#src/v3/bot/cash';
import { P } from '#src/v3/data/params';
import { holdingLimit, trackLength } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import type { Player, SideId } from '#src/v3/types';

/** How many years in ten a bonus tied to one kind of move is taken to come up. */
const NOW_AND_THEN = 0.3;
/** What room for one more company is worth for each year there is to fill it, up to a few. */
const ROOM_A_YEAR = 14;
const YEARS_TO_FILL = 6;

/** Cells the player's companies have still to walk, for the discounts on walking them. */
function cellsLeft(player: Player): number {
  return player.holdings.reduce(
    (sum, holding) => sum + trackLength(player, holding) - holding.growth,
    0
  );
}

/** Cash a side brings a year that shows nowhere else in what a player is worth. */
const YEARLY: Partial<Record<SideId, number>> = {
  DVD: P.DVD_CASH,
  // About a card a year is played, dearer for one of these two and cheaper for the other.
  PAS: P.PAS_CASH * NOW_AND_THEN - P.PAS_DRIVER,
  ACT: P.PAS_DRIVER,
  E: P.E_BONUS * NOW_AND_THEN,
  SHORT: P.E_BONUS * NOW_AND_THEN,
  MOM: P.MOM_CASH * NOW_AND_THEN,
};

/**
 * What the player's philosophies are worth beyond what they change on the table today. It
 * only matters when a tile is committed; the other sides show in prices, costs and scores.
 */
export function sidesValue(state: GameState, index: number): number {
  const player = state.players[index];
  const years = yearsLeft(state);
  const rates = RATES.slice(0, years).reduce((sum, rate) => sum + rate, 0);
  const yearly = player.sides.reduce((sum, side) => sum + (YEARLY[side] ?? 0), 0);
  const compound = player.sides.includes('CMP')
    ? P.CMP_DISC * Math.min(years, cellsLeft(player)) * RATES[Math.ceil(years / 2)]
    : 0;
  const room = (holdingLimit(player) - P.HOLD) * ROOM_A_YEAR * Math.min(years, YEARS_TO_FILL);
  return yearly * rates + compound + room;
}

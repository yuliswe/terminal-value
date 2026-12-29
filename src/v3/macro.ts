import { companyOf, macroOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { INDUSTRIES, isMoated, stageOf } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import type { Industry, MacroId } from '#src/v3/types';

const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, value));

/**
 * Moves an industry multiple by whole cells and returns how many it really moved: it stops
 * at the ends of the track, and nothing moves it once the end has been triggered.
 */
export function moveMultiple(
  state: GameState,
  industry: Industry,
  cells: number
): number {
  if (state.trigger !== null) return 0;
  const before = state.multiples[industry];
  state.multiples[industry] = clamp(
    state.multiples[industry] + cells * P.MSTEP,
    P.MMIN,
    P.MMAX
  );
  return Math.abs(state.multiples[industry] - before) / P.MSTEP;
}

/** Turns the next macro card face up and carries out everything on it that happens at once. */
export function flipMacro(state: GameState): MacroId {
  const id = state.macroDeck.pop();
  if (!id) throw new Error('The macro deck is empty');
  const spec = macroOf(id);
  state.macro = id;
  for (const industry of INDUSTRIES) {
    const cells = (spec.now.all ?? 0) + (spec.now[industry] ?? 0);
    if (cells) moveMultiple(state, industry, cells);
    const shift = spec.base[industry];
    if (shift)
      state.bases[industry] = clamp(
        state.bases[industry] + shift * P.MSTEP,
        P.BMIN,
        P.BMAX
      );
  }
  if (id === 'hike') state.rate = 1;
  if (id === 'cut') state.rate = -1;
  if (id === 'tax') state.taxCredit = true;
  if (id === 'regulate') state.regulation = true;
  for (const player of state.players)
    for (const holding of player.holdings) {
      const { industry } = companyOf(holding.cardId);
      const mature = stageOf(holding) === 'M';
      if (id === 'techshift' && industry === 'T' && mature)
        holding.impairment += isMoated(player, holding) ? 0 : 1;
      if (id === 'carbon' && industry === 'R')
        holding.impairment += isMoated(player, holding) ? 0 : 1;
      if (id === 'cliff' && industry === 'H' && mature && holding.patents > 0)
        holding.patents -= 1;
    }
  return id;
}

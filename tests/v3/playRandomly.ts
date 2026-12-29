import { legalOptions } from '#src/v3/options';
import { nextRandom } from '#src/v3/rng';
import { createGame } from '#src/v3/setup';
import type { GameState } from '#src/v3/state';
import { checkInvariants } from '#tests/v3/invariants';

const IDLE = new Set(['pass', 'order', 'cancelOrder']);

/** Plays a whole game by picking uniformly among the legal actions, passes less often. */
export function playRandomly(
  playerCount: number,
  seed: number,
  watch: (state: GameState) => void = () => undefined
): {
  state: GameState;
  steps: number;
  kinds: Record<string, number>;
} {
  const players = Array.from({ length: playerCount }, (_, index) => ({
    id: `p${index}`,
    name: `玩家${index + 1}`,
    isBot: true,
  }));
  let state = createGame({ players, seed });
  let rng = seed ^ 0x5bd1e995;
  const kinds: Record<string, number> = {};
  let steps = 0;
  while (state.phase !== 'finished') {
    watch(state);
    const options = legalOptions(state);
    if (options.length === 0) throw new Error('Nobody can do anything');
    // Orders alone can be placed and cancelled for ever, so they do not rule a pass out.
    const idle = options.every(({ action }) => IDLE.has(action.kind));
    const useful = idle
      ? options
      : options.filter(option => option.action.kind !== 'pass');
    const roll = nextRandom(rng);
    rng = roll.seed;
    const pool = useful.length > 0 ? useful : options;
    const picked = pool[Math.floor(roll.value * pool.length)];
    kinds[picked.action.kind] = (kinds[picked.action.kind] ?? 0) + 1;
    state = picked.next;
    checkInvariants(state);
    steps += 1;
    if (steps > 4000) throw new Error('The game does not end');
  }
  return { state, steps, kinds };
}

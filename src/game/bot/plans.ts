import { nextRandom } from '#src/game/rng';
import type { Philosophies } from '#src/game/types';

type Plan = Required<Philosophies>;

/** The eight builds: one side of each of the three philosophy tiles. */
export const BOT_PLANS: Plan[] = (['leverage', 'equity'] as const).flatMap(
  financing =>
    (['growth', 'value'] as const).flatMap(picking =>
      (['intrinsic', 'market'] as const).map(valuation => ({
        financing,
        picking,
        valuation,
      }))
    )
);

export function randomBotPlan(seed: number): { plan: Plan; seed: number } {
  const roll = nextRandom(seed);
  return {
    plan: BOT_PLANS[Math.floor(roll.value * BOT_PLANS.length)],
    seed: roll.seed,
  };
}

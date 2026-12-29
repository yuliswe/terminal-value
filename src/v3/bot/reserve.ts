import { cashFlowOf, interestDue } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';

/** Cash a computer player keeps back so that this year's settlement does not sink it. */
export function reserveOf(state: GameState, index: number): number {
  const player = state.players[index];
  const flows = player.holdings.map(holding => cashFlowOf(player, holding));
  const coming = flows.reduce(
    (sum, flow) => sum + (flow < 0 ? flow : flow / 2),
    0
  );
  return Math.max(0, interestDue(state, player) + player.owed - coming);
}

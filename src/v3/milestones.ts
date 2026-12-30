import { MILESTONES, REWARDS } from '#src/v3/data/milestones';
import { note } from '#src/v3/effects';
import { milestoneMet } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import type { MilestoneId } from '#src/v3/types';

/** One milestone for each reward, the first of its pile in a shuffled list of them all. */
export function dealMilestones(shuffledIds: MilestoneId[]): MilestoneId[] {
  return REWARDS.flatMap(({ id: reward }) => {
    const pile = MILESTONES.filter(spec => spec.reward === reward);
    const first = shuffledIds.find(id => pile.some(spec => spec.id === id));
    return first ? [first] : [];
  });
}

function unlock(state: GameState, playerIndex: number, id: MilestoneId): void {
  const spec = MILESTONES.find(each => each.id === id);
  const reward = REWARDS.find(each => each.id === spec?.reward);
  state.players[playerIndex].milestones.push(id);
  note(state, playerIndex, `达成里程碑「${spec?.name}」，解锁「${reward?.name}」`);
}

/** At the end of a player's own turn: every milestone they now meet is theirs for good. */
export function checkMilestones(state: GameState, playerIndex: number): void {
  const { milestones } = state.players[playerIndex];
  state.milestoneRow
    .filter(id => !milestones.includes(id) && milestoneMet(state, playerIndex, id))
    .forEach(id => unlock(state, playerIndex, id));
}

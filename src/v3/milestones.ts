import { MILESTONES } from '#src/v3/data/milestones';
import { P } from '#src/v3/data/params';
import { drawMilestone } from '#src/v3/decks';
import { note } from '#src/v3/effects';
import { revealReports } from '#src/v3/reports';
import { milestoneMet } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import type { MilestoneId } from '#src/v3/types';

/** Milestones face up at once: one fewer than the players. */
export function milestoneRowSize(playerCount: number): number {
  return P.MSR_ROW[playerCount];
}

/** Turns milestones face up until the row is full or none are left. */
export function fillMilestoneRow(state: GameState): void {
  const size = milestoneRowSize(state.players.length);
  while (state.milestoneRow.length < size) {
    const next = drawMilestone(state);
    if (!next) return;
    state.milestoneRow.push(next);
  }
}

/** Year end: the unclaimed milestone that has lain longest makes way for a new one. */
export function rotateMilestones(state: GameState): void {
  const oldest = state.milestoneRow.shift();
  if (oldest) state.milestoneDiscard.push(oldest);
  fillMilestoneRow(state);
}

/**
 * Takes a face-up milestone at the end of the player's turn. Taking the last one a
 * player needs triggers the end of the game.
 */
export function claimMilestone(
  state: GameState,
  playerIndex: number,
  id: MilestoneId
): void {
  const player = state.players[playerIndex];
  if (!state.milestoneRow.includes(id))
    throw new Error('That milestone is not on the table');
  if (!milestoneMet(state, playerIndex, id))
    throw new Error('You do not meet every condition of that milestone');
  state.milestoneRow = state.milestoneRow.filter(shown => shown !== id);
  player.milestones.push(id);
  const name = MILESTONES.find(spec => spec.id === id)?.name ?? id;
  note(state, playerIndex, `拿下里程碑「${name}」，得 ${P.MSR_PTS} 分`);
  fillMilestoneRow(state);
  const needed = P.MSR_END[state.players.length];
  if (state.trigger === null && player.milestones.length >= needed) {
    note(state, playerIndex, '终局触发：其他玩家各再做一个行动', 'system');
    // The last thing that moves a multiple, so it comes before the trigger is set.
    revealReports(state);
    state.trigger = playerIndex;
    const count = state.players.length;
    state.finalQueue = Array.from(
      { length: count - 1 },
      (_, offset) => (playerIndex + 1 + offset) % count
    );
  }
}

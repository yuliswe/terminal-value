import { P } from '#src/v3/data/params';
import { note } from '#src/v3/effects';
import { claimMilestone } from '#src/v3/milestones';
import { beginSettlement } from '#src/v3/settlement';
import { newTurn } from '#src/v3/state';
import type { GameState, Turn } from '#src/v3/state';
import type { ActionSlot, MilestoneId, Player } from '#src/v3/types';

const SLOT_NAME: Record<ActionSlot, string> = {
  research: '调研',
  acquire: '收购',
  operate: '经营',
  finance: '融资',
  exit: '退出',
};

/** The turn of the player now acting; nobody acts while a decision is pending. */
export function turnOf(state: GameState, playerIndex: number): Turn {
  const { turn } = state;
  if (state.phase !== 'playing' || !turn) throw new Error('No turn is open');
  if (state.pending.length > 0)
    throw new Error('The game is waiting for a decision');
  if (turn.playerIndex !== playerIndex) throw new Error('Not your turn');
  return turn;
}

export function currentPlayer(state: GameState): Player {
  if (!state.turn) throw new Error('No turn is open');
  return state.players[state.turn.playerIndex];
}

/**
 * Spends this turn on an action. Each action can be chosen once a year; in the last
 * action after the end is triggered any of the five may be chosen again.
 */
export function claimSlot(
  state: GameState,
  playerIndex: number,
  slot: ActionSlot
): Turn {
  const turn = turnOf(state, playerIndex);
  if (turn.slot === slot && !turn.closed) return turn;
  if (turn.slot !== null)
    throw new Error('You have already taken your action this turn');
  const player = state.players[playerIndex];
  if (state.trigger === null) {
    if (player.usedSlots.includes(slot))
      throw new Error(`You have already used ${SLOT_NAME[slot]} this year`);
    player.usedSlots.push(slot);
  }
  turn.slot = slot;
  return turn;
}

/** Puts the action disc on a slot and does nothing with it. */
export function passAction(
  state: GameState,
  playerIndex: number,
  slot: ActionSlot
): void {
  const turn = turnOf(state, playerIndex);
  if (turn.slot !== null) throw new Error('You have already acted this turn');
  claimSlot(state, playerIndex, slot).closed = true;
  note(state, playerIndex, `在「${SLOT_NAME[slot]}」上空过`);
}

function finish(state: GameState): void {
  state.phase = 'finished';
  state.turn = null;
  note(state, null, '游戏结束，开始算分', 'system');
}

/** Whether the player has an action disc left to place this year. */
export function hasDisc(player: Player): boolean {
  return player.usedSlots.length < P.NACT;
}

function seatToMove(state: GameState): Player {
  const { players, startIndex, turnNumber } = state;
  return players[(startIndex + turnNumber) % players.length];
}

function nextTurn(state: GameState): void {
  const count = state.players.length;
  if (state.trigger !== null) {
    const next = state.finalQueue.shift();
    if (next === undefined) finish(state);
    else state.turn = newTurn(next);
    return;
  }
  // A player who bought a company in a sale inquiry has already spent the disc of a turn.
  do {
    state.turnNumber += 1;
  } while (state.turnNumber < P.NACT * count && !hasDisc(seatToMove(state)));
  if (state.turnNumber >= P.NACT * count) beginSettlement(state);
  else state.turn = newTurn((state.startIndex + state.turnNumber) % count);
}

/** Ends the turn, optionally taking one milestone first, and passes play on. */
export function endTurn(
  state: GameState,
  playerIndex: number,
  claim?: MilestoneId
): void {
  const turn = turnOf(state, playerIndex);
  if (turn.slot === null)
    throw new Error('Take an action, or pass on one, before ending your turn');
  if (claim) claimMilestone(state, playerIndex, claim);
  nextTurn(state);
}

import type { Action, BackAction } from '#src/v3/game';
import type { GameView } from '#src/v3/view';

export const MAX_PLAYERS = 4;
export const MIN_PLAYERS = 2;
export const MAX_NAME_LENGTH = 16;

export type MemberView = {
  id: string;
  name: string;
  isBot: boolean;
  connected: boolean;
};

/** Everything one browser needs to draw a room. */
export type RoomView = {
  roomId: string;
  hostId: string;
  /** The viewer's own member id, or null for someone watching. */
  youId: string | null;
  members: MemberView[];
  game: GameView | null;
};

export type Credentials = { roomId: string; memberId: string; token: string };

export type CreateRoomRequest = { name: string };
export type JoinRoomRequest = { name: string };
export type TokenRequest = { token: string };
export type KickRequest = { token: string; memberId: string };
/** A move in the game, or taking this turn's moves back. */
export type PlayerAction = Action | BackAction;
export type ActionRequest = { token: string; action: PlayerAction };
export type ErrorResponse = { error: string };

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { Env } from '#src/server/env';
import type { GameState } from '#src/v3/state';
import { upgradeGame } from '#src/v3/upgrade';

const VERSION = 1;
const EXTENSION = '.json';

export type StoredMember = {
  id: string;
  token: string;
  name: string;
  isBot: boolean;
};

/** Everything needed to bring a room back after the server restarts. */
export type StoredRoom = {
  version: number;
  id: string;
  hostId: string;
  members: StoredMember[];
  game: GameState | null;
  updatedAt: number;
};

function roomsDir(): string {
  return resolve(Env.dataDir, 'rooms');
}

function fileOf(roomId: string): string {
  return join(roomsDir(), `${roomId}${EXTENSION}`);
}

/**
 * Writes a room to disk before the move that changed it is answered. The file
 * is replaced in one step, so a crash mid-write leaves the previous version.
 */
export function saveRoom(room: Omit<StoredRoom, 'version'>): void {
  mkdirSync(roomsDir(), { recursive: true });
  const file = fileOf(room.id);
  const temporary = `${file}.tmp`;
  const stored: StoredRoom = { version: VERSION, ...room };
  // Seat tokens are in the file, so only the server's user may read it.
  writeFileSync(temporary, JSON.stringify(stored), { mode: 0o600 });
  renameSync(temporary, file);
}

export function deleteRoom(roomId: string): void {
  rmSync(fileOf(roomId), { force: true });
}

/** Whether the saved game was played by the rules this server knows. */
function isCurrentGame(game: unknown): game is GameState {
  if (typeof game !== 'object' || game === null) return false;
  const { pending, players } = game as GameState;
  // Before 恶意收购 became a card, a company had a yes-or-no pill instead of a count.
  return (
    Array.isArray(pending) &&
    players.every(player =>
      player.holdings.every(holding => typeof holding.pillMarkers === 'number')
    )
  );
}

/** Games saved before each move was remembered can only go back to the checkpoint. */
function withSteps(game: GameState): GameState {
  if (Array.isArray(game.steps)) return game;
  return { ...game, steps: [], canUndo: false, canRestart: game.canUndo };
}

function readRoom(file: string): StoredRoom | null {
  try {
    const stored = JSON.parse(readFileSync(file, 'utf8')) as StoredRoom;
    const valid =
      stored.version === VERSION &&
      typeof stored.id === 'string' &&
      Array.isArray(stored.members);
    if (!valid) return null;
    // A game of an earlier edition cannot go on; its players return to the lobby.
    return {
      ...stored,
      game: isCurrentGame(stored.game) ? upgradeGame(withSteps(stored.game)) : null,
    };
  } catch {
    return null;
  }
}

export function loadRooms(): StoredRoom[] {
  if (!existsSync(roomsDir())) return [];
  const rooms: StoredRoom[] = [];
  for (const name of readdirSync(roomsDir())) {
    if (!name.endsWith(EXTENSION)) continue;
    const room = readRoom(join(roomsDir(), name));
    if (room) rooms.push(room);
    else console.error(`Skipping unreadable room file ${name}`);
  }
  return rooms;
}

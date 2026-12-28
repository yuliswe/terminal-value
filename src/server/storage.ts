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
import type { GameState, Philosophies } from '#src/game/types';
import { Env } from '#src/server/env';

const VERSION = 1;
const EXTENSION = '.json';

export type StoredMember = {
  id: string;
  token: string;
  name: string;
  isBot: boolean;
  botPlan?: Required<Philosophies>;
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

function readRoom(file: string): StoredRoom | null {
  try {
    const stored = JSON.parse(readFileSync(file, 'utf8')) as StoredRoom;
    const valid =
      stored.version === VERSION &&
      typeof stored.id === 'string' &&
      Array.isArray(stored.members);
    return valid ? stored : null;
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

import { randomBytes, randomInt } from 'node:crypto';
import { chooseBotAction } from '#src/game/bot/choose';
import { BOT_PLANS } from '#src/game/bot/plans';
import { actingPlayer, applyAction } from '#src/game/engine';
import { ensure } from '#src/game/errors';
import { createGame } from '#src/game/setup';
import type { Action, GameState, Philosophies } from '#src/game/types';
import { toView } from '#src/game/view';
import { Env } from '#src/server/env';
import { deleteRoom, loadRooms, saveRoom } from '#src/server/storage';
import {
  type Credentials,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type RoomView,
} from '#src/shared/protocol';

const ROOM_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_ID_LENGTH = 6;
const MAX_ROOMS = 500;

type Member = {
  id: string;
  token: string;
  name: string;
  isBot: boolean;
  botPlan?: Required<Philosophies>;
  connections: number;
};

type Listener = () => void;

export type Room = {
  id: string;
  hostId: string;
  members: Member[];
  game: GameState | null;
  updatedAt: number;
  listeners: Set<Listener>;
  botTimer: NodeJS.Timeout | null;
};

const rooms = new Map<string, Room>();

function newId(bytes: number): string {
  return randomBytes(bytes).toString('base64url');
}

function newRoomId(): string {
  for (;;) {
    const id = Array.from(
      { length: ROOM_ID_LENGTH },
      () => ROOM_ID_ALPHABET[randomInt(ROOM_ID_ALPHABET.length)]
    ).join('');
    if (!rooms.has(id)) return id;
  }
}

function cleanName(name: unknown): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  ensure(trimmed.length > 0, '请输入名字');
  return trimmed.slice(0, MAX_NAME_LENGTH);
}

function newMember(name: string, isBot: boolean): Member {
  return { id: newId(6), token: newId(18), name, isBot, connections: 0 };
}

export function findRoom(roomId: string): Room {
  const room = rooms.get(roomId.toUpperCase());
  ensure(room, '找不到这个房间，它可能已经关闭');
  return room;
}

function memberByToken(room: Room, token: unknown): Member {
  const member = room.members.find(
    candidate => !candidate.isBot && candidate.token === token
  );
  ensure(member, '你不在这个房间里');
  return member;
}

function requireHost(room: Room, token: unknown): Member {
  const member = memberByToken(room, token);
  ensure(member.id === room.hostId, '只有房主可以这样做');
  return member;
}

function notify(room: Room): void {
  for (const listener of room.listeners) listener();
}

function persist(room: Room): void {
  try {
    saveRoom({
      id: room.id,
      hostId: room.hostId,
      members: room.members.map(({ connections, ...member }) => {
        void connections;
        return member;
      }),
      game: room.game,
      updatedAt: room.updatedAt,
    });
  } catch (error) {
    // A full or read-only disk must not stop the game that is being played.
    console.error(`Could not save room ${room.id}`, error);
  }
}

/** Every change to a room goes through here: save it, then tell the browsers. */
function changed(room: Room): void {
  room.updatedAt = Date.now();
  persist(room);
  notify(room);
}

/** Lets computer players move, one at a time, whenever the game waits on one. */
function scheduleBots(room: Room): void {
  if (room.botTimer || !room.game) return;
  const actor = actingPlayer(room.game);
  if (actor === null || !room.game.players[actor].isBot) return;
  room.botTimer = setTimeout(() => {
    room.botTimer = null;
    const { game } = room;
    const waitingOn = game ? actingPlayer(game) : null;
    if (!game || waitingOn === null || !game.players[waitingOn].isBot) return;
    room.game = applyAction(game, waitingOn, chooseBotAction(game, waitingOn));
    changed(room);
    scheduleBots(room);
  }, Env.botDelayMs);
}

export function createRoom(name: unknown): Credentials {
  ensure(rooms.size < MAX_ROOMS, '服务器上的房间太多了，请稍后再试');
  const host = newMember(cleanName(name), false);
  const room: Room = {
    id: newRoomId(),
    hostId: host.id,
    members: [host],
    game: null,
    updatedAt: Date.now(),
    listeners: new Set(),
    botTimer: null,
  };
  rooms.set(room.id, room);
  persist(room);
  return { roomId: room.id, memberId: host.id, token: host.token };
}

export function joinRoom(room: Room, name: unknown): Credentials {
  ensure(!room.game, '游戏已经开始，不能再加入');
  ensure(room.members.length < MAX_PLAYERS, '房间已经满了');
  const member = newMember(cleanName(name), false);
  room.members.push(member);
  changed(room);
  return { roomId: room.id, memberId: member.id, token: member.token };
}

export function addBot(room: Room, token: unknown): void {
  requireHost(room, token);
  ensure(!room.game, '游戏已经开始');
  ensure(room.members.length < MAX_PLAYERS, '房间已经满了');
  const number = room.members.filter(member => member.isBot).length + 1;
  const bot = newMember(`电脑 ${number}`, true);
  bot.botPlan = BOT_PLANS[randomInt(BOT_PLANS.length)];
  room.members.push(bot);
  changed(room);
}

export function removeMember(
  room: Room,
  token: unknown,
  memberId: unknown
): void {
  const host = requireHost(room, token);
  ensure(!room.game, '游戏已经开始');
  ensure(memberId !== host.id, '房主不能移除自己');
  room.members = room.members.filter(member => member.id !== memberId);
  changed(room);
}

export function startGame(room: Room, token: unknown): void {
  requireHost(room, token);
  ensure(!room.game, '游戏已经开始');
  ensure(room.members.length >= MIN_PLAYERS, '至少需要 2 位玩家');
  room.game = createGame({
    players: room.members.map(member => ({
      id: member.id,
      name: member.name,
      isBot: member.isBot,
      botPlan: member.botPlan,
    })),
    seed: randomInt(2 ** 31),
  });
  changed(room);
  scheduleBots(room);
}

/** Back to the lobby with the same people, to play again. */
export function resetGame(room: Room, token: unknown): void {
  requireHost(room, token);
  ensure(room.game?.phase === 'finished', '这一局还没有结束');
  room.game = null;
  changed(room);
}

export function playAction(room: Room, token: unknown, action: Action): void {
  const member = memberByToken(room, token);
  ensure(room.game, '游戏还没有开始');
  const playerIndex = room.game.players.findIndex(
    player => player.id === member.id
  );
  ensure(playerIndex >= 0, '你不是这一局的玩家');
  room.game = applyAction(room.game, playerIndex, action);
  changed(room);
  scheduleBots(room);
}

export function viewRoom(room: Room, token: unknown): RoomView {
  const viewer = room.members.find(
    member => !member.isBot && member.token === token
  );
  const playerIndex =
    room.game && viewer
      ? room.game.players.findIndex(player => player.id === viewer.id)
      : -1;
  return {
    roomId: room.id,
    hostId: room.hostId,
    youId: viewer?.id ?? null,
    members: room.members.map(member => ({
      id: member.id,
      name: member.name,
      isBot: member.isBot,
      connected: member.isBot || member.connections > 0,
    })),
    game: room.game
      ? toView(room.game, playerIndex >= 0 ? playerIndex : null)
      : null,
  };
}

/** Registers a live connection. Returns the function that removes it. */
export function subscribe(
  room: Room,
  token: unknown,
  listener: Listener
): () => void {
  const member = room.members.find(
    candidate => !candidate.isBot && candidate.token === token
  );
  if (member) {
    // Tell the others first; the caller sends this connection its own first view.
    member.connections += 1;
    notify(room);
  }
  room.listeners.add(listener);
  return () => {
    room.listeners.delete(listener);
    if (member) {
      member.connections -= 1;
      notify(room);
    }
  };
}

export function removeIdleRooms(now: number): void {
  const limit = Env.roomIdleHours * 60 * 60 * 1000;
  for (const [id, room] of rooms) {
    if (room.listeners.size > 0 || now - room.updatedAt < limit) continue;
    if (room.botTimer) clearTimeout(room.botTimer);
    rooms.delete(id);
    deleteRoom(id);
  }
}

/**
 * Replaces what is in memory with the rooms saved on disk. Called once at
 * startup, so that a restart continues every game where it stopped.
 */
export function restoreRooms(): number {
  for (const room of rooms.values())
    if (room.botTimer) clearTimeout(room.botTimer);
  rooms.clear();
  for (const stored of loadRooms()) {
    const room: Room = {
      id: stored.id,
      hostId: stored.hostId,
      members: stored.members.map(member => ({ ...member, connections: 0 })),
      game: stored.game,
      updatedAt: stored.updatedAt,
      listeners: new Set(),
      botTimer: null,
    };
    rooms.set(room.id, room);
    scheduleBots(room);
  }
  return rooms.size;
}

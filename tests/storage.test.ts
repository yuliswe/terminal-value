import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Env } from '#src/server/env';
import * as rooms from '#src/server/rooms';
import { saveRoom } from '#src/server/storage';
import type { PlayerAction } from '#src/shared/protocol';
import type { GameState } from '#src/v3/state';
import type { GameView } from '#src/v3/view';

// tests/test.setupBeforeEnv.ts points the data directory at a scratch folder.
const { dataDir } = Env;

function startedRoom() {
  const host = rooms.createRoom('甲');
  const guest = rooms.joinRoom(rooms.findRoom(host.roomId), '乙');
  rooms.startGame(rooms.findRoom(host.roomId), host.token);
  return { host, guest, roomId: host.roomId };
}

/** The one of the two players the game is waiting for, and what they see. */
function actor(roomId: string, tokens: string[]): { token: string; game: GameView } {
  const room = rooms.findRoom(roomId);
  for (const token of tokens) {
    const { game } = rooms.viewRoom(room, token);
    if (game && game.awaited === game.you) return { token, game };
  }
  throw new Error('Nobody is awaited');
}

/** Both players buy the first founder company they are allowed to. */
function chooseFounders(roomId: string, tokens: string[]): void {
  for (let i = 0; i < 2; i++) {
    const { token, game } = actor(roomId, tokens);
    rooms.playAction(rooms.findRoom(roomId), token, game.options[0]);
  }
}

describe('saving rooms to disk', () => {
  it('continues a game exactly where it stopped after a restart', () => {
    const { host, guest, roomId } = startedRoom();
    const tokens = [host.token, guest.token];
    chooseFounders(roomId, tokens);
    const { token } = actor(roomId, tokens);
    rooms.playAction(rooms.findRoom(roomId), token, { kind: 'researchDeck' });
    const before = rooms.findRoom(roomId);
    const hostView = JSON.stringify(rooms.viewRoom(before, host.token));
    const guestView = JSON.stringify(rooms.viewRoom(before, guest.token));

    expect(rooms.restoreRooms()).toBeGreaterThanOrEqual(1);

    const after = rooms.findRoom(roomId);
    expect(after).not.toBe(before);
    expect(JSON.stringify(rooms.viewRoom(after, host.token))).toBe(hostView);
    expect(JSON.stringify(rooms.viewRoom(after, guest.token))).toBe(guestView);
    expect(after.game!.driverDeck).toEqual(before.game!.driverDeck);

    const [decision] = after.game!.pending;
    if (decision.kind !== 'keep') throw new Error('expected a pending draw');
    rooms.playAction(after, token, {
      kind: 'keep',
      cardIds: decision.options.slice(0, decision.keep),
    });
    const { game } = rooms.findRoom(roomId);
    expect(game!.pending).toHaveLength(0);
    expect(game!.turn?.slot).toBe('research');
  });

  it('still lets a player take back a move made before the restart', () => {
    const { host, guest, roomId } = startedRoom();
    const tokens = [host.token, guest.token];
    chooseFounders(roomId, tokens);
    const { token } = actor(roomId, tokens);
    rooms.playAction(rooms.findRoom(roomId), token, {
      kind: 'pass',
      slot: 'exit',
    });
    rooms.restoreRooms();
    const room = rooms.findRoom(roomId);
    expect(room.game!.canUndo).toBe(true);
    rooms.playAction(room, token, { kind: 'undo' });
    expect(rooms.findRoom(roomId).game!.turn?.slot).toBeNull();
    expect(
      JSON.stringify(rooms.viewRoom(rooms.findRoom(roomId), token))
    ).not.toContain('checkpoint');
  });

  it('keeps every step of a turn over a restart, and tells nobody about them', () => {
    const { host, guest, roomId } = startedRoom();
    const tokens = [host.token, guest.token];
    chooseFounders(roomId, tokens);
    const { token } = actor(roomId, tokens);
    const send = (action: PlayerAction) =>
      rooms.playAction(rooms.findRoom(roomId), token, action);
    send({ kind: 'pass', slot: 'exit' });
    rooms.restoreRooms();
    const saved = rooms.findRoom(roomId).game!;
    expect(saved.steps).toHaveLength(1);
    for (const viewer of [...tokens, null]) {
      const view = rooms.viewRoom(rooms.findRoom(roomId), viewer).game!;
      expect(view).not.toHaveProperty('steps');
      expect(view).not.toHaveProperty('checkpoint');
      expect(view.canRestart).toBe(viewer === token);
    }
    send({ kind: 'restart' });
    expect(rooms.findRoom(roomId).game!.turn?.slot).toBeNull();
  });

  it('loads a game saved before steps were kept, which can only start the turn over', () => {
    const { host, guest, roomId } = startedRoom();
    const tokens = [host.token, guest.token];
    chooseFounders(roomId, tokens);
    const { token } = actor(roomId, tokens);
    const room = rooms.findRoom(roomId);
    rooms.playAction(room, token, { kind: 'pass', slot: 'exit' });
    const { steps, canRestart, ...old } = room.game!;
    expect([steps.length, canRestart]).toEqual([1, true]);
    saveRoom({ ...room, game: old as GameState, updatedAt: 1 });
    rooms.restoreRooms();
    const { game } = rooms.findRoom(roomId);
    expect(game).toMatchObject({ canUndo: false, canRestart: true });
    rooms.playAction(rooms.findRoom(roomId), token, { kind: 'restart' });
    expect(rooms.findRoom(roomId).game!.turn?.slot).toBeNull();
  });

  it('keeps a lobby and its seats before the game has started', () => {
    const host = rooms.createRoom('房主');
    const guest = rooms.joinRoom(rooms.findRoom(host.roomId), '客人');
    rooms.addBot(rooms.findRoom(host.roomId), host.token);
    rooms.restoreRooms();
    const view = rooms.viewRoom(rooms.findRoom(host.roomId), guest.token);
    expect(view.members.map(member => member.name)).toEqual([
      '房主',
      '客人',
      '电脑 1',
    ]);
    expect(view.youId).toBe(guest.memberId);
    expect(view.hostId).toBe(host.memberId);
  });

  it('does not write seat tokens into what other players receive', () => {
    const { host, guest, roomId } = startedRoom();
    const view = JSON.stringify(
      rooms.viewRoom(rooms.findRoom(roomId), guest.token)
    );
    expect(view).not.toContain(host.token);
  });

  it('skips a damaged file instead of refusing to start', () => {
    const { roomId } = startedRoom();
    writeFileSync(join(dataDir, 'rooms', 'BROKEN.json'), '{ not json');
    expect(rooms.restoreRooms()).toBeGreaterThanOrEqual(1);
    expect(rooms.findRoom(roomId).game).not.toBeNull();
  });

  it('sends a game saved before pill markers were counted back to the lobby', () => {
    const { host, guest, roomId } = startedRoom();
    chooseFounders(roomId, [host.token, guest.token]);
    const file = join(dataDir, 'rooms', `${roomId}.json`);
    writeFileSync(
      file,
      readFileSync(file, 'utf8').replaceAll('"pillMarkers":0', '"pill":false')
    );
    rooms.restoreRooms();
    expect(rooms.viewRoom(rooms.findRoom(roomId), host.token).game).toBeNull();
  });

  it('sends the players of a first-edition game back to the lobby', () => {
    const { host, roomId } = startedRoom();
    const file = join(dataDir, 'rooms', `${roomId}.json`);
    const stored = JSON.parse(readFileSync(file, 'utf8')) as { game: unknown };
    stored.game = { year: 3, turn: { stage: { kind: 'choose' } }, players: [] };
    writeFileSync(file, JSON.stringify(stored));
    rooms.restoreRooms();
    const view = rooms.viewRoom(rooms.findRoom(roomId), host.token);
    expect(view.game).toBeNull();
    expect(view.members).toHaveLength(2);
    rooms.startGame(rooms.findRoom(roomId), host.token);
    expect(rooms.findRoom(roomId).game!.phase).toBe('founding');
  });

  it('deletes the file of a room nobody has used for a long time', () => {
    const { roomId } = startedRoom();
    const files = () => readdirSync(join(dataDir, 'rooms'));
    expect(files()).toContain(`${roomId}.json`);
    rooms.removeIdleRooms(Date.now() + 1000 * 60 * 60 * 24 * 365);
    expect(files()).not.toContain(`${roomId}.json`);
    expect(() => rooms.findRoom(roomId)).toThrow('找不到这个房间');
  });
});

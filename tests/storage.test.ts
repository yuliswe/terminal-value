import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

type Rooms = typeof import('#src/server/rooms');

let rooms: Rooms;
let dataDir: string;

beforeAll(async () => {
  // The data directory is read once, when the server modules are first loaded.
  dataDir = mkdtempSync(join(tmpdir(), 'terminal-value-'));
  process.env.DATA_DIR = dataDir;
  process.env.BOT_DELAY_MS = '0';
  rooms = await import('#src/server/rooms');
});

function startedRoom() {
  const host = rooms.createRoom('甲');
  const guest = rooms.joinRoom(rooms.findRoom(host.roomId), '乙');
  rooms.startGame(rooms.findRoom(host.roomId), host.token);
  return { host, guest, roomId: host.roomId };
}

/** The token of whichever of the two players the game is waiting for. */
function actorToken(roomId: string, tokens: string[]): string {
  const room = rooms.findRoom(roomId);
  const acting = tokens.find(token => {
    const view = rooms.viewRoom(room, token);
    return view.game!.turn.playerIndex === view.game!.you;
  });
  return acting!;
}

describe('saving rooms to disk', () => {
  it('continues a game exactly where it stopped after a restart', () => {
    const { host, guest, roomId } = startedRoom();
    const tokens = [host.token, guest.token];
    rooms.playAction(rooms.findRoom(roomId), actorToken(roomId, tokens), {
      type: 'research',
      source: 'deck',
    });
    const before = rooms.findRoom(roomId);
    const hostView = JSON.stringify(rooms.viewRoom(before, host.token));
    const guestView = JSON.stringify(rooms.viewRoom(before, guest.token));

    expect(rooms.restoreRooms()).toBeGreaterThanOrEqual(1);

    const after = rooms.findRoom(roomId);
    expect(after).not.toBe(before);
    expect(JSON.stringify(rooms.viewRoom(after, host.token))).toBe(hostView);
    expect(JSON.stringify(rooms.viewRoom(after, guest.token))).toBe(guestView);
    expect(after.game!.deck).toEqual(before.game!.deck);

    const { stage } = after.game!.turn;
    if (stage.kind !== 'researchKeep')
      throw new Error('expected a pending draw');
    rooms.playAction(after, actorToken(roomId, tokens), {
      type: 'researchKeep',
      discard: stage.cards[0],
    });
    expect(rooms.findRoom(roomId).game!.turn.stage.kind).toBe('confirm');
  });

  it('still lets a player take back a move made before the restart', () => {
    const { host, guest, roomId } = startedRoom();
    const tokens = [host.token, guest.token];
    const token = actorToken(roomId, tokens);
    rooms.playAction(rooms.findRoom(roomId), token, {
      type: 'pass',
      slot: 'exit',
    });
    rooms.restoreRooms();
    const room = rooms.findRoom(roomId);
    expect(room.game!.turn.canUndo).toBe(true);
    rooms.playAction(room, token, { type: 'undo' });
    expect(rooms.findRoom(roomId).game!.turn.stage.kind).toBe('choose');
    expect(
      JSON.stringify(rooms.viewRoom(rooms.findRoom(roomId), token))
    ).not.toContain('checkpoint');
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

  it('deletes the file of a room nobody has used for a long time', () => {
    const { roomId } = startedRoom();
    const files = () => readdirSync(join(dataDir, 'rooms'));
    expect(files()).toContain(`${roomId}.json`);
    rooms.removeIdleRooms(Date.now() + 1000 * 60 * 60 * 24 * 365);
    expect(files()).not.toContain(`${roomId}.json`);
    expect(() => rooms.findRoom(roomId)).toThrow('找不到这个房间');
  });
});

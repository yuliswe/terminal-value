import { engineMessage } from '#src/server/engineErrors';
import { GameError } from '#src/server/errors';
import * as rooms from '#src/server/rooms';
import type { PlayerAction } from '#src/shared/protocol';

/** A started two player room, with whoever is asked first as `first`. */
function startedRoom() {
  const host = rooms.createRoom('甲');
  const room = rooms.findRoom(host.roomId);
  const guest = rooms.joinRoom(room, '乙');
  rooms.startGame(room, host.token);
  const tokens = [host.token, guest.token];
  const isAwaited = (token: string): boolean => {
    const { game } = rooms.viewRoom(room, token);
    return game !== null && game.awaited === game.you;
  };
  const first = tokens.find(isAwaited) ?? '';
  const second = tokens.find(token => token !== first) ?? '';
  return { room, first, second, isAwaited };
}

/** The room once both founders are bought: `first` has the first turn. */
function playingRoom() {
  const started = startedRoom();
  for (const token of [started.first, started.second]) {
    const { game } = rooms.viewRoom(started.room, token);
    rooms.playAction(started.room, token, game!.options[0]);
  }
  return started;
}

function messageOf(run: () => void): string {
  try {
    run();
  } catch (error) {
    if (error instanceof GameError) return error.message;
    throw error;
  }
  return '';
}

/** Lets the timers of the computer players run until they have nothing left to do. */
async function untilPersonAwaited(room: rooms.Room): Promise<void> {
  for (let waits = 0; waits < 2000; waits++) {
    const { game } = rooms.viewRoom(room, null);
    if (!game || game.awaited === null) return;
    if (!game.players[game.awaited].isBot) return;
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  throw new Error('The computer players never finished');
}

describe('playing in a room', () => {
  it('gives legal options only to the player the game is waiting for', () => {
    const { room, first, second } = startedRoom();
    expect(rooms.viewRoom(room, first).game!.options.length).toBeGreaterThan(0);
    expect(rooms.viewRoom(room, second).game!.options).toEqual([]);
    expect(rooms.viewRoom(room, null).game!.you).toBeNull();
  });

  it('passes the turn on when it is ended', () => {
    const { room, first, second, isAwaited } = playingRoom();
    rooms.playAction(room, first, { kind: 'pass', slot: 'exit' });
    rooms.playAction(room, first, { kind: 'endTurn' });
    expect(isAwaited(second)).toBe(true);
  });

  it('lets computer players answer without being asked', async () => {
    const host = rooms.createRoom('甲');
    const room = rooms.findRoom(host.roomId);
    rooms.addBot(room, host.token);
    rooms.startGame(room, host.token);
    await untilPersonAwaited(room);
    const { game } = rooms.viewRoom(room, host.token);
    expect(game!.awaited).toBe(game!.you);
  });
});

describe('moves the engine refuses', () => {
  it('are explained in Chinese and change nothing', () => {
    const { room, first, second } = playingRoom();
    const before = room.game;
    const refused = (token: string, action: PlayerAction): string =>
      messageOf(() => rooms.playAction(room, token, action));
    expect(refused(second, { kind: 'researchDeck' })).toBe('还没轮到你');
    expect(refused(first, { kind: 'endTurn' })).toContain('先做一个行动');
    expect(refused(first, { kind: 'undo' })).toBe('没有可以撤回的步骤');
    expect(refused(first, { kind: 'sell', cardId: 'nothing' })).toBe(
      '这一步现在不能做'
    );
    expect(room.game).toBe(before);
  });

  it('are refused when a browser makes a field up', () => {
    const { room, first } = playingRoom();
    const made = (action: unknown): string =>
      messageOf(() => rooms.playAction(room, first, action as PlayerAction));
    expect(made({ kind: 'pass', slot: 'holiday' })).toBe('没有这个行动');
    expect(made(null)).toBe('请求格式不对');
    expect(room.game!.turn?.slot).toBeNull();
  });

  it('are explained for reports, sale inquiries and reorganizations', () => {
    const refusals: [english: string, shown: string][] = [
      ['No report can be opened in the last action', '不能起手'],
      ['That card is not in your hand', '不在你手里'],
      ['A stake is 4, 8 or 12', '4、8 或 12'],
      ['A report of that direction has been opened this year', '已经有人'],
      ['That multiple is at the end of its track', '到头'],
      ['An offer is more than 54 and at most 78', '高于公布价'],
      ['That player made no offer', '没有出价'],
      ['No reorganization in the last action', '不能破产重组'],
      ['You still have companies', '还有公司'],
      ['You have no action disc left', '圆片'],
      ['You can still afford a company', '买得起'],
      ['Not one of the cards turned up', '翻出来的公司'],
    ];
    for (const [english, shown] of refusals)
      expect(engineMessage(new Error(english))).toContain(shown);
    const { room, first } = playingRoom();
    const refused = messageOf(() =>
      rooms.playAction(room, first, { kind: 'reorganize' })
    );
    expect(refused).toBe('面前还有公司，不能破产重组');
  });

  it('have a fallback for a message nobody translated', () => {
    expect(engineMessage(new Error('Something else'))).toBe('这一步现在不能做');
    expect(engineMessage(new Error('Not enough cash'))).toBe('现金不够');
    expect(engineMessage(new Error('黑石煤业 cannot grow right now'))).toBe(
      '这家公司现在走不了下一格'
    );
  });
});

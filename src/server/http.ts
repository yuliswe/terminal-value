import {
  type IncomingMessage,
  type Server,
  type ServerResponse,
  createServer,
} from 'node:http';
import { GameError } from '#src/server/errors';
import {
  type Room,
  addBot,
  createRoom,
  findRoom,
  joinRoom,
  playAction,
  removeIdleRooms,
  removeMember,
  resetGame,
  startGame,
  subscribe,
  viewRoom,
} from '#src/server/rooms';
import { serveClient } from '#src/server/static';

const MAX_BODY_BYTES = 64 * 1024;
const KEEP_ALIVE_MS = 25_000;
const CLEANUP_MS = 10 * 60 * 1000;

type Body = Record<string, unknown>;

async function readBody(request: IncomingMessage): Promise<Body> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new GameError('请求太大');
    chunks.push(chunk as Buffer);
  }
  if (chunks.length === 0) return {};
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Body) : {};
  } catch {
    throw new GameError('请求格式不对');
  }
}

function sendJson(
  response: ServerResponse,
  status: number,
  body: unknown
): void {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  response.end(JSON.stringify(body));
}

/** Keeps one browser up to date over server-sent events. */
function streamRoom(
  room: Room,
  token: string | null,
  request: IncomingMessage,
  response: ServerResponse
): void {
  response.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-store',
    connection: 'keep-alive',
    'x-accel-buffering': 'no',
  });
  const push = () =>
    response.write(`data: ${JSON.stringify(viewRoom(room, token))}\n\n`);
  const unsubscribe = subscribe(room, token, push);
  const keepAlive = setInterval(
    () => response.write(': ping\n\n'),
    KEEP_ALIVE_MS
  );
  push();
  request.on('close', () => {
    clearInterval(keepAlive);
    unsubscribe();
  });
}

type RoomCommand = (room: Room, body: Body) => unknown;

const ROOM_COMMANDS: Record<string, RoomCommand> = {
  join: (room, body) => joinRoom(room, body.name),
  bots: (room, body) => addBot(room, body.token),
  kick: (room, body) => removeMember(room, body.token, body.memberId),
  start: (room, body) => startGame(room, body.token),
  reset: (room, body) => resetGame(room, body.token),
  action: (room, body) =>
    playAction(
      room,
      body.token,
      body.action as Parameters<typeof playAction>[2]
    ),
};

async function handleApi(
  request: IncomingMessage,
  response: ServerResponse,
  url: URL
): Promise<void> {
  const [, , , roomId, command] = url.pathname.split('/');
  if (request.method === 'POST' && !roomId) {
    const body = await readBody(request);
    sendJson(response, 200, createRoom(body.name));
    return;
  }
  const room = findRoom(roomId ?? '');
  if (request.method === 'GET' && command === 'events') {
    streamRoom(room, url.searchParams.get('token'), request, response);
    return;
  }
  const run =
    request.method === 'POST' ? ROOM_COMMANDS[command ?? ''] : undefined;
  if (!run) {
    sendJson(response, 404, { error: '没有这个接口' });
    return;
  }
  sendJson(response, 200, run(room, await readBody(request)) ?? { ok: true });
}

function handleError(response: ServerResponse, error: unknown): void {
  if (response.headersSent) {
    response.end();
    return;
  }
  if (error instanceof GameError) {
    sendJson(response, 400, { error: error.message });
    return;
  }
  console.error(error);
  sendJson(response, 500, { error: '服务器出错了' });
}

export function createGameServer(): Server {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (!url.pathname.startsWith('/api/rooms')) {
      serveClient(url.pathname, response);
      return;
    }
    handleApi(request, response, url).catch(error =>
      handleError(response, error)
    );
  });
  const cleanup = setInterval(() => removeIdleRooms(Date.now()), CLEANUP_MS);
  cleanup.unref();
  server.on('close', () => clearInterval(cleanup));
  return server;
}

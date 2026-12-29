import { fetchWithTimeout } from '#src/client/fetchWithTimeout';
import type { TurnStart } from '#src/client/v3/score/turnStart';
import type { Credentials, PlayerAction } from '#src/shared/protocol';

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetchWithTimeout(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? '请求失败');
  return data;
}

function roomPath(roomId: string, command: string): string {
  return `/api/rooms/${encodeURIComponent(roomId)}/${command}`;
}

export const api = {
  createRoom: (name: string) => post<Credentials>('/api/rooms', { name }),
  joinRoom: (roomId: string, name: string) =>
    post<Credentials>(roomPath(roomId, 'join'), { name }),
  addBot: ({ roomId, token }: Credentials) =>
    post(roomPath(roomId, 'bots'), { token }),
  kick: ({ roomId, token }: Credentials, memberId: string) =>
    post(roomPath(roomId, 'kick'), { token, memberId }),
  start: ({ roomId, token }: Credentials) =>
    post(roomPath(roomId, 'start'), { token }),
  reset: ({ roomId, token }: Credentials) =>
    post(roomPath(roomId, 'reset'), { token }),
  action: ({ roomId, token }: Credentials, action: PlayerAction) =>
    post(roomPath(roomId, 'action'), { token, action }),
};

export function eventsUrl(roomId: string, token: string | null): string {
  const query = token ? `?token=${encodeURIComponent(token)}` : '';
  return roomPath(roomId, 'events') + query;
}

/** Browser storage can be unavailable or full, so every use is guarded. */
function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Without storage the player only loses their seat on a page reload.
  }
}

export function loadCredentials(roomId: string): Credentials | null {
  const stored = readStored(`terminal-value:room:${roomId}`);
  if (!stored) return null;
  try {
    return JSON.parse(stored) as Credentials;
  } catch {
    return null;
  }
}

export function saveCredentials(credentials: Credentials): void {
  writeStored(
    `terminal-value:room:${credentials.roomId}`,
    JSON.stringify(credentials)
  );
}

/** The scores at the start of the turn, kept so that a page reload does not lose them. */
export function loadTurnStart(roomId: string): TurnStart | null {
  const stored = readStored(`terminal-value:turn:${roomId}`);
  if (!stored) return null;
  try {
    const start = JSON.parse(stored) as TurnStart | null;
    // One kept by an earlier version of the page lacks figures the comparison needs.
    const whole = start?.players.every(
      player =>
        typeof player.cashFlow === 'number' &&
        typeof player.interest === 'number'
    );
    return whole ? start : null;
  } catch {
    return null;
  }
}

export function saveTurnStart(roomId: string, start: TurnStart | null): void {
  writeStored(`terminal-value:turn:${roomId}`, JSON.stringify(start));
}

export function loadName(): string {
  return readStored('terminal-value:name') ?? '';
}

export function saveName(name: string): void {
  writeStored('terminal-value:name', name);
}

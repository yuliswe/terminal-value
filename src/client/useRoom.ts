import { useEffect, useRef, useState } from 'react';
import { eventsUrl, loadTurnStart, saveTurnStart } from '#src/client/api';
import { captureBefore } from '#src/client/motion/flights';
import { nextTurnStart, type TurnStart } from '#src/client/v3/score/turnStart';
import type { RoomView } from '#src/shared/protocol';

export type RoomStatus = 'connecting' | 'live' | 'reconnecting' | 'missing';

/** Follows a room over server-sent events. The browser reconnects by itself. */
export function useRoom(
  roomId: string,
  token: string | null
): {
  room: RoomView | null;
  status: RoomStatus;
  turnStart: TurnStart | null;
} {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [turnStart, setTurnStart] = useState(() => loadTurnStart(roomId));
  const [status, setStatus] = useState<RoomStatus>('connecting');
  const shown = useRef<RoomView | null>(null);
  const start = useRef<TurnStart | null>(turnStart);

  useEffect(() => {
    let received = false;
    const source = new EventSource(eventsUrl(roomId, token));
    source.onmessage = event => {
      received = true;
      const next = JSON.parse(event.data as string) as RoomView;
      // The old picture is still on the screen here: note where the cards are.
      captureBefore(shown.current?.game ?? null);
      shown.current = next;
      setRoom(next);
      start.current = nextTurnStart(start.current, next.game);
      saveTurnStart(roomId, start.current);
      setTurnStart(start.current);
      setStatus('live');
    };
    source.onerror = () => {
      // An unknown room answers with an error instead of a stream.
      if (!received) {
        setStatus('missing');
        source.close();
      } else {
        setStatus('reconnecting');
      }
    };
    return () => source.close();
  }, [roomId, token]);

  return { room, status, turnStart };
}

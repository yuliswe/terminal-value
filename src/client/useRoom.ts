import { useEffect, useRef, useState } from 'react';
import { eventsUrl } from '#src/client/api';
import { captureBefore } from '#src/client/motion/flights';
import type { RoomView } from '#src/shared/protocol';

export type RoomStatus = 'connecting' | 'live' | 'reconnecting' | 'missing';

/** Follows a room over server-sent events. The browser reconnects by itself. */
export function useRoom(
  roomId: string,
  token: string | null
): { room: RoomView | null; status: RoomStatus } {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [status, setStatus] = useState<RoomStatus>('connecting');
  const shown = useRef<RoomView | null>(null);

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

  return { room, status };
}

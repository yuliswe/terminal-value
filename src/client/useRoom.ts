import { useEffect, useState } from 'react';
import { eventsUrl } from '#src/client/api';
import type { RoomView } from '#src/shared/protocol';

export type RoomStatus = 'connecting' | 'live' | 'reconnecting' | 'missing';

/** Follows a room over server-sent events. The browser reconnects by itself. */
export function useRoom(
  roomId: string,
  token: string | null
): { room: RoomView | null; status: RoomStatus } {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [status, setStatus] = useState<RoomStatus>('connecting');

  useEffect(() => {
    let received = false;
    const source = new EventSource(eventsUrl(roomId, token));
    source.onmessage = event => {
      received = true;
      setRoom(JSON.parse(event.data as string) as RoomView);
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

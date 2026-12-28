import { useState } from 'react';
import { Home } from '#src/client/Home';
import { RoomScreen } from '#src/client/RoomScreen';

function roomIdFromPath(): string | null {
  const match = /^\/r\/([A-Za-z0-9]+)/.exec(window.location.pathname);
  return match ? match[1].toUpperCase() : null;
}

export function App() {
  const [roomId, setRoomId] = useState(roomIdFromPath);

  const enterRoom = (id: string) => {
    window.history.pushState(null, '', `/r/${id}`);
    setRoomId(id);
  };

  return roomId ? <RoomScreen roomId={roomId} /> : <Home onEnter={enterRoom} />;
}

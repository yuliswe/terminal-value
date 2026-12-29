import { type FormEvent, useState } from 'react';
import {
  api,
  loadCredentials,
  loadName,
  saveCredentials,
  saveName,
} from '#src/client/api';
import { Lobby } from '#src/client/Lobby';
import { ScreenLayer } from '#src/client/screen/ScreenLayer';
import { useRoom } from '#src/client/useRoom';
import { GameScreen } from '#src/client/v3/GameScreen';
import { type Credentials, MAX_NAME_LENGTH } from '#src/shared/protocol';

function JoinForm({
  roomId,
  onJoined,
  onWatch,
}: {
  roomId: string;
  onJoined: (credentials: Credentials) => void;
  onWatch: () => void;
}) {
  const [name, setName] = useState(loadName);
  const [error, setError] = useState('');

  const join = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const credentials = await api.joinRoom(roomId, name);
      saveName(name.trim());
      saveCredentials(credentials);
      onJoined(credentials);
    } catch (problem) {
      setError((problem as Error).message);
    }
  };

  return (
    <main className='home'>
      <h1>终值</h1>
      <p className='tagline'>加入房间 {roomId}</p>
      <form className='panel' onSubmit={join}>
        <label htmlFor='name'>你的名字</label>
        <input
          id='name'
          value={name}
          maxLength={MAX_NAME_LENGTH}
          onChange={event => setName(event.target.value)}
          autoFocus
        />
        <button className='primary' disabled={!name.trim()}>
          加入
        </button>
        {error && (
          <>
            <p className='error'>{error}</p>
            <button type='button' onClick={onWatch}>
              只旁观
            </button>
          </>
        )}
      </form>
    </main>
  );
}

export function RoomScreen({ roomId }: { roomId: string }) {
  const [credentials, setCredentials] = useState(() => loadCredentials(roomId));
  const [watching, setWatching] = useState(false);
  const [error, setError] = useState('');
  const { room, status, turnStart } = useRoom(roomId, credentials?.token ?? null);

  /** Runs a request and shows the server's message if it is refused. */
  const attempt = (request: Promise<unknown>) => {
    setError('');
    request.catch((problem: Error) => setError(problem.message));
  };

  if (status === 'missing')
    return (
      <main className='home'>
        <h1>终值</h1>
        <p className='tagline'>找不到房间 {roomId}，它可能已经关闭。</p>
        <a className='button primary' href='/'>
          回到首页
        </a>
      </main>
    );
  if (!room) return <main className='home'>正在连接…</main>;

  const isMember = credentials !== null && room.youId !== null;
  if (!isMember && !watching)
    return (
      <JoinForm
        roomId={roomId}
        onJoined={setCredentials}
        onWatch={() => setWatching(true)}
      />
    );

  const banner = (
    <ScreenLayer>
      {status === 'reconnecting' && (
        <div className='toast'>连接断开了，正在重连…</div>
      )}
      {error && (
        <div className='toast error' onClick={() => setError('')}>
          {error}
        </div>
      )}
    </ScreenLayer>
  );

  if (!room.game)
    return (
      <>
        {banner}
        <Lobby
          room={room}
          onAddBot={() => credentials && attempt(api.addBot(credentials))}
          onKick={memberId =>
            credentials && attempt(api.kick(credentials, memberId))
          }
          onStart={() => credentials && attempt(api.start(credentials))}
        />
      </>
    );

  return (
    <>
      {banner}
      <GameScreen
        room={room}
        game={room.game}
        turnStart={turnStart}
        onAction={action =>
          credentials && attempt(api.action(credentials, action))
        }
        onReset={() => credentials && attempt(api.reset(credentials))}
      />
    </>
  );
}

import { useState } from 'react';
import { Help } from '#src/client/help/Help';
import { MAX_PLAYERS, MIN_PLAYERS, type RoomView } from '#src/shared/protocol';

function ShareLink({ roomId }: { roomId: string }) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/r/${roomId}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className='share'>
      <input readOnly value={link} onFocus={event => event.target.select()} />
      <button onClick={copy}>{copied ? '已复制' : '复制链接'}</button>
    </div>
  );
}

export function Lobby({
  room,
  onAddBot,
  onKick,
  onStart,
}: {
  room: RoomView;
  onAddBot: () => void;
  onKick: (memberId: string) => void;
  onStart: () => void;
}) {
  const isHost = room.youId === room.hostId;
  const full = room.members.length >= MAX_PLAYERS;
  const enough = room.members.length >= MIN_PLAYERS;

  return (
    <main className='home'>
      <h1>终值</h1>
      <p className='tagline'>房间 {room.roomId}</p>
      <section className='panel'>
        <label>把这个链接发给朋友</label>
        <ShareLink roomId={room.roomId} />
        <label>
          玩家（{room.members.length} / {MAX_PLAYERS}）
        </label>
        <ul className='members'>
          {room.members.map(member => (
            <li key={member.id}>
              <span className={member.connected ? 'dot on' : 'dot'} />
              <span className='member-name'>{member.name}</span>
              {member.id === room.hostId && <span className='chip'>房主</span>}
              {member.id === room.youId && <span className='chip'>你</span>}
              {member.isBot && <span className='chip'>电脑</span>}
              {isHost && member.id !== room.hostId && (
                <button className='small' onClick={() => onKick(member.id)}>
                  移除
                </button>
              )}
            </li>
          ))}
        </ul>
        {isHost ? (
          <div className='row'>
            <button onClick={onAddBot} disabled={full}>
              加一个电脑玩家
            </button>
            <button className='primary' onClick={onStart} disabled={!enough}>
              开始游戏
            </button>
          </div>
        ) : (
          <p className='hint'>等房主开始游戏…</p>
        )}
        {isHost && !enough && (
          <p className='hint'>至少需要 2 位玩家，可以加电脑玩家补位。</p>
        )}
      </section>
      <p className='hint'>
        第一次玩？<Help topic='overview'>怎么玩</Help> ·{' '}
        <Help topic='index'>全部规则</Help>
      </p>
    </main>
  );
}

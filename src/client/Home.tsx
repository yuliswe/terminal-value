import { type FormEvent, useState } from 'react';
import { api, loadName, saveCredentials, saveName } from '#src/client/api';
import { Help } from '#src/client/help/Help';
import { MAX_NAME_LENGTH } from '#src/shared/protocol';

export function Home({ onEnter }: { onEnter: (roomId: string) => void }) {
  const [name, setName] = useState(loadName);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const credentials = await api.createRoom(name);
      saveName(name.trim());
      saveCredentials(credentials);
      onEnter(credentials.roomId);
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };

  return (
    <main className='home'>
      <h1>终值</h1>
      <p className='tagline'>Terminal Value · 一局游戏学会给公司估值</p>
      <form className='panel' onSubmit={create}>
        <label htmlFor='name'>你的名字</label>
        <input
          id='name'
          value={name}
          maxLength={MAX_NAME_LENGTH}
          onChange={event => setName(event.target.value)}
          placeholder='最多 16 个字'
          autoFocus
        />
        <button className='primary' disabled={busy || !name.trim()}>
          开一个房间
        </button>
        {error && <p className='error'>{error}</p>}
      </form>
      <p className='hint'>
        开好房间后，把链接发给朋友就能一起玩。2 到 4 人，人不够可以加电脑玩家。
      </p>
      <p className='hint'>
        <Help topic='overview'>怎么玩</Help> ·{' '}
        <Help topic='index'>全部规则</Help>
      </p>
    </main>
  );
}

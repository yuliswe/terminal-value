import { useEffect, useLayoutEffect, useState } from 'react';
import { ActionPanel } from '#src/client/game/ActionPanel';
import { Board } from '#src/client/game/Board';
import { CardView } from '#src/client/game/Cards';
import { DecisionPanel } from '#src/client/game/DecisionPanel';
import { LogPanel } from '#src/client/game/LogPanel';
import { PlayerPanel } from '#src/client/game/PlayerPanel';
import { ScoreBoard } from '#src/client/game/ScoreBoard';
import { liveScores, placeOf, scoreDetail } from '#src/client/game/ScoreTrack';
import { Help } from '#src/client/help/Help';
import { useHelp } from '#src/client/help/HelpProvider';
import { playMotion, resetMotion } from '#src/client/motion/flights';
import { HAND_LIMIT } from '#src/game/constants';
import { actingPlayer } from '#src/game/engine';
import type { Action, GameView } from '#src/game/types';
import type { RoomView } from '#src/shared/protocol';

const WAITING_FOR: Record<string, string> = {
  retain: '决定要不要收现金流',
  default: '选择清算哪家公司',
  philosophy: '翻定理念板块',
  discard: '弃手牌',
};

function Waiting({ game, actor }: { game: GameView; actor: number }) {
  const { name } = game.players[actor];
  const what = game.decision
    ? `财年结算：等 ${name} ${WAITING_FOR[game.decision.kind]}`
    : `等 ${name} 行动`;
  return <p className='muted'>{what}…</p>;
}

function Controls({
  game,
  onAction,
}: {
  game: GameView;
  onAction: (action: Action) => void;
}) {
  const actor = actingPlayer(game);
  if (actor === null) return null;
  if (game.you === null || actor !== game.you)
    return <Waiting game={game} actor={actor} />;
  if (game.decision)
    return (
      <DecisionPanel game={game} decision={game.decision} onAction={onAction} />
    );
  // The key resets the form state whenever a new turn or stage begins.
  const turnKey = `${game.year}-${game.turn.actionsDone}-${game.turn.stage.kind}`;
  return (
    <ActionPanel key={turnKey} game={game} me={game.you} onAction={onAction} />
  );
}

/** The viewer's own score, always in sight above the action buttons. */
function YourScore({ game }: { game: GameView }) {
  if (game.you === null) return null;
  const scores = liveScores(game);
  return (
    <Help
      topic='scoreTrack'
      className='your-score'
      detail={scoreDetail(game, scores[game.you])}
    >
      你 {scores[game.you].total} 分 · 第 {placeOf(scores, game.you)} /{' '}
      {game.players.length}
    </Help>
  );
}

function Hand({ game }: { game: GameView }) {
  if (game.you === null) return null;
  const { hand } = game.players[game.you];
  return (
    <>
      <h3>
        <Help topic='hand'>你的手牌</Help>（{hand.length} 张，年末上限{' '}
        {HAND_LIMIT} 张）· 点牌上的数字和标签看说明
      </h3>
      <div className='cards'>
        {hand.length === 0 && <span className='muted'>没有手牌</span>}
        {hand.map(cardId => (
          <CardView key={cardId} cardId={cardId} multiples={game.multiples} />
        ))}
      </div>
    </>
  );
}

/** Players in table order, starting with the viewer. */
function seatOrder(game: GameView): number[] {
  const first = game.you ?? 0;
  return game.players.map(
    (_, offset) => (first + offset) % game.players.length
  );
}

type Pane = 'board' | 'players' | 'log';

const PANES: { id: Pane; label: string }[] = [
  { id: 'board', label: '牌桌' },
  { id: 'players', label: '玩家' },
  { id: 'log', label: '记录' },
];

/** On a phone one pane shows at a time; on a wide screen all of them do. */
function PaneTabs({
  pane,
  onChange,
}: {
  pane: Pane;
  onChange: (pane: Pane) => void;
}) {
  const openHelp = useHelp();
  return (
    <nav className='pane-tabs'>
      {PANES.map(({ id, label }) => (
        <button
          key={id}
          className={pane === id ? 'chosen' : ''}
          data-anchor={`tab-${id}`}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
      <button className='rules-tab' onClick={() => openHelp('index')}>
        规则
      </button>
    </nav>
  );
}

export function GameScreen({
  room,
  game,
  onAction,
  onReset,
}: {
  room: RoomView;
  game: GameView;
  onAction: (action: Action) => void;
  onReset: () => void;
}) {
  const [pane, setPane] = useState<Pane>('board');
  const [dockOpen, setDockOpen] = useState(true);
  // After every new state is drawn, show where the cards went.
  useLayoutEffect(() => playMotion(game), [game]);
  useEffect(() => resetMotion, []);
  const actor = actingPlayer(game);
  const yourTurn = actor !== null && actor === game.you;
  const dockClasses = ['dock', yourTurn && 'yours', !dockOpen && 'closed'];

  return (
    <div className={`game pane-${pane}`}>
      <PaneTabs pane={pane} onChange={setPane} />
      <div className='table'>
        {game.result && (
          <ScoreBoard
            game={game}
            result={game.result}
            canReset={room.youId === room.hostId}
            onReset={onReset}
          />
        )}
        <div className='pane board-pane'>
          <Board game={game} />
        </div>
        <div className='pane players-pane'>
          {seatOrder(game).map(playerIndex => (
            <PlayerPanel
              key={playerIndex}
              game={game}
              playerIndex={playerIndex}
              acting={actor === playerIndex}
            />
          ))}
        </div>
        <div className='bottom-space' />
      </div>
      <div className='pane log-pane'>
        <LogPanel log={game.log} />
      </div>
      {!game.result && (
        <footer className={dockClasses.filter(Boolean).join(' ')}>
          <div className='dock-inner'>
            <div className='dock-bar'>
              {yourTurn ? (
                <span className='your-turn'>轮到你了</span>
              ) : (
                <span className='muted bar-wait'>
                  {actor !== null && `等 ${game.players[actor].name}`}
                </span>
              )}
              <YourScore game={game} />
              <button
                className='small dock-toggle'
                onClick={() => setDockOpen(!dockOpen)}
              >
                {dockOpen ? '收起' : '展开'}
              </button>
            </div>
            <div className='dock-body'>
              <div className='controls'>
                <Controls game={game} onAction={onAction} />
              </div>
              <Hand game={game} />
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}

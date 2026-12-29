import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Help } from '#src/client/help/Help';
import { useHelp } from '#src/client/help/HelpProvider';
import { playMotion, resetMotion } from '#src/client/motion/flights';
import { ActionPanel } from '#src/client/v3/actions/ActionPanel';
import { RaidSwap } from '#src/client/v3/actions/RaidSwap';
import { Board } from '#src/client/v3/board/Board';
import { CardView } from '#src/client/v3/cards/CardView';
import { DecisionPanel } from '#src/client/v3/decisions/DecisionPanel';
import { classes, plain } from '#src/client/v3/labels';
import { LogPanel } from '#src/client/v3/LogPanel';
import type { OnAction } from '#src/client/v3/options';
import { PlayerPanel } from '#src/client/v3/players/PlayerPanel';
import { placeOf, scoreDetail } from '#src/client/v3/score/score';
import { ScoreSheet } from '#src/client/v3/score/ScoreSheet';
import type { TurnStart } from '#src/client/v3/score/turnStart';
import { waitingText } from '#src/client/v3/waiting';
import type { RoomView } from '#src/shared/protocol';
import { driverIn } from '#src/v3/cards';
import { handLimit } from '#src/v3/settlement';
import type { GameView } from '#src/v3/view';

type PlayProps = {
  game: GameView;
  turnStart: TurnStart | null;
  onAction: OnAction;
};

function Controls({ game, turnStart, onAction }: PlayProps) {
  if (game.you === null || game.awaited !== game.you)
    return <p className='muted'>{waitingText(game)}</p>;
  const [decision] = game.pending;
  if (decision)
    return (
      <DecisionPanel
        key={`${decision.kind}-${game.year}-${game.log.length}`}
        game={game}
        me={game.you}
        decision={decision}
        onAction={onAction}
      />
    );
  // The key resets the forms whenever a new turn or action begins.
  const turnKey = `${game.year}-${game.turnNumber}-${game.finalQueue.length}-${game.turn?.slot ?? 'none'}`;
  return (
    <ActionPanel
      key={turnKey}
      game={game}
      me={game.you}
      turnStart={turnStart}
      onAction={onAction}
    />
  );
}

/** The viewer's own cash and score, always in sight above the action buttons. */
function YourScore({ game }: { game: GameView }) {
  if (game.you === null) return null;
  const line = game.scores[game.you];
  return (
    <Help
      topic='scoreTrack'
      className='your-score'
      detail={scoreDetail(game, line)}
    >
      现金 {line.cash} · {plain(line.total)} 分 · 第{' '}
      {placeOf(game.scores, game.you)} / {game.players.length}
    </Help>
  );
}

/** A card in hand. Only 恶意收购 has something to do on the card itself. */
function HandCard({
  game,
  cardId,
  onAction,
}: {
  game: GameView;
  cardId: string;
  onAction: OnAction;
}) {
  return (
    <CardView game={game} cardId={cardId}>
      {driverIn([cardId], 'raid') && <RaidSwap game={game} onAction={onAction} />}
    </CardView>
  );
}

function Hand({ game, onAction }: Pick<PlayProps, 'game' | 'onAction'>) {
  if (game.you === null) return null;
  const player = game.players[game.you];
  const { hand } = player;
  // While these cards are being chosen among, the form above already shows them.
  if (game.awaited === game.you && game.pending[0]?.kind === 'discard')
    return null;
  return (
    <div className='hand-pane'>
      <h3>
        <Help topic='hand'>你的手牌</Help>（{hand.length} 张，年末上限{' '}
        {handLimit(player)} 张）
      </h3>
      <div className='cards hand'>
        {hand.length === 0 && <span className='muted'>没有手牌</span>}
        {hand.map(cardId => (
          <HandCard
            key={cardId}
            game={game}
            cardId={cardId}
            onAction={onAction}
          />
        ))}
      </div>
    </div>
  );
}

function Dock(props: PlayProps) {
  const { game } = props;
  const [open, setOpen] = useState(true);
  const dock = useRef<HTMLElement>(null);
  const yours = game.awaited !== null && game.awaited === game.you;
  const asked = `${game.awaited}-${game.pending[0]?.kind}-${game.turn?.slot}`;
  // A new question starts at its top, wherever the last one had been scrolled to.
  useEffect(() => {
    dock.current?.scrollTo(0, 0);
  }, [asked]);
  return (
    <footer
      ref={dock}
      className={classes('dock', yours && 'yours', !open && 'closed')}
    >
      <div className='dock-inner'>
        <div className='dock-bar'>
          {yours ? (
            <span className='your-turn'>轮到你了</span>
          ) : (
            <span className='muted bar-wait'>{waitingText(game)}</span>
          )}
          <YourScore game={game} />
          <button className='small dock-toggle' onClick={() => setOpen(!open)}>
            {open ? '收起' : '展开'}
          </button>
        </div>
        <div className='dock-body'>
          <div className='controls'>
            <Controls {...props} />
          </div>
          <Hand game={game} onAction={props.onAction} />
        </div>
      </div>
    </footer>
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
  turnStart,
  onAction,
  onReset,
}: PlayProps & { room: RoomView; onReset: () => void }) {
  const [pane, setPane] = useState<Pane>('board');
  // After every new state is drawn, show where the cards went.
  useLayoutEffect(() => playMotion(game), [game]);
  useEffect(() => resetMotion, []);
  const over = game.phase === 'finished';

  return (
    <div className={`game pane-${pane}`}>
      <PaneTabs pane={pane} onChange={setPane} />
      <div className='table'>
        {over && (
          <ScoreSheet
            game={game}
            canReset={room.youId === room.hostId}
            onReset={onReset}
          />
        )}
        <div className='pane board-pane'>
          <Board game={game} />
        </div>
        <div className='pane players-pane'>
          {seatOrder(game).map(playerIndex => (
            <PlayerPanel key={playerIndex} game={game} playerIndex={playerIndex} />
          ))}
        </div>
        <div className='bottom-space' />
      </div>
      <div className='pane log-pane'>
        <LogPanel game={game} />
      </div>
      {!over && <Dock game={game} turnStart={turnStart} onAction={onAction} />}
    </div>
  );
}

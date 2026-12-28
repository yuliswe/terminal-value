import { ActionPanel } from '#src/client/game/ActionPanel';
import { Board } from '#src/client/game/Board';
import { CardView } from '#src/client/game/Cards';
import { DecisionPanel } from '#src/client/game/DecisionPanel';
import { LogPanel } from '#src/client/game/LogPanel';
import { PlayerPanel } from '#src/client/game/PlayerPanel';
import { ScoreBoard } from '#src/client/game/ScoreBoard';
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

function Hand({ game }: { game: GameView }) {
  if (game.you === null) return null;
  const { hand } = game.players[game.you];
  return (
    <>
      <h3>你的手牌（{hand.length} 张，年末上限 6 张）</h3>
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
  const actor = actingPlayer(game);
  const yourTurn = actor !== null && actor === game.you;

  return (
    <div className='game'>
      <div className='table'>
        {game.result && (
          <ScoreBoard
            game={game}
            result={game.result}
            canReset={room.youId === room.hostId}
            onReset={onReset}
          />
        )}
        <Board game={game} />
        {seatOrder(game).map(playerIndex => (
          <PlayerPanel
            key={playerIndex}
            game={game}
            playerIndex={playerIndex}
            acting={actor === playerIndex}
          />
        ))}
        <div className='bottom-space' />
      </div>
      <LogPanel log={game.log} />
      {!game.result && (
        <footer className={yourTurn ? 'dock yours' : 'dock'}>
          <div className='dock-inner'>
            {yourTurn && <div className='your-turn'>轮到你了</div>}
            <div className='controls'>
              <Controls game={game} onAction={onAction} />
            </div>
            <Hand game={game} />
          </div>
        </footer>
      )}
    </div>
  );
}

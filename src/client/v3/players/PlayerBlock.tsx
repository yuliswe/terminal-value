import { Help } from '#src/client/help/Help';
import {
  classes,
  plain,
  PLAYER_COLORS,
  SLOT_NAMES,
  SLOTS,
} from '#src/client/v3/labels';
import { Income } from '#src/client/v3/players/Income';
import { milestoneAbout, rewardOf } from '#src/client/v3/board/milestoneAbout';
import { PlayerMarks } from '#src/client/v3/players/PlayerMarks';
import { Tiles } from '#src/client/v3/players/Tiles';
import { placeOf, scoreAbout } from '#src/client/v3/score/score';
import type { GameView } from '#src/v3/view';

type BlockProps = { game: GameView; playerIndex: number };

function Stat({
  name,
  value,
  anchor,
}: {
  name: string;
  value: number | string;
  /** Lets cards fly to and from this number. */
  anchor?: string;
}) {
  return (
    <span className='stat' data-anchor={anchor}>
      {name} <b>{typeof value === 'number' ? plain(value) : value}</b>
    </span>
  );
}

function Stats({ game, playerIndex }: BlockProps) {
  const player = game.players[playerIndex];
  return (
    <div className='stats'>
      <Stat name='现金' value={player.cash} />
      {player.owed > 0 && (
        <span className='stat owed'>
          欠款 <b>{player.owed}</b>
        </span>
      )}
      <Income game={game} playerIndex={playerIndex} />
      <Stat
        name='手牌'
        value={player.handCount}
        anchor={`hand-${playerIndex}`}
      />
      <Stat name='退出' value={player.exits} />
      <Stat
        name='里程碑'
        value={`${player.milestones.length} / ${game.milestoneRow.length}`}
      />
    </div>
  );
}

/** The rewards the player has unlocked. */
function Rewards({ game, playerIndex }: BlockProps) {
  return (
    <>
      {game.players[playerIndex].milestones.map(id => (
        <Help
          key={id}
          topic='milestone'
          className='mark-chip reward'
          about={milestoneAbout(game, id)}
        >
          {rewardOf(id).name}
        </Help>
      ))}
    </>
  );
}

function BlockHead({
  game,
  playerIndex,
  viewed,
}: BlockProps & { viewed: boolean }) {
  const line = game.scores[playerIndex];
  return (
    <div className='block-head'>
      <span style={{ color: PLAYER_COLORS[playerIndex] }}>●</span>
      {/* The click goes on to the block, which switches the table to this player. */}
      <button className='block-name' aria-pressed={viewed}>
        {placeOf(game.scores, playerIndex)}. {game.players[playerIndex].name}
      </button>
      <Help
        topic='scoreTrack'
        className='block-score'
        about={scoreAbout(game, line)}
      >
        {plain(line.total)} 分
      </Help>
    </div>
  );
}

/** Everything public about one player in a few lines. A tap shows their table. */
export function PlayerBlock({
  game,
  playerIndex,
  viewed,
  onView,
}: BlockProps & {
  viewed: boolean;
  onView: (playerIndex: number) => void;
}) {
  const { usedSlots } = game.players[playerIndex];
  const acting = game.awaited === playerIndex;
  return (
    <section
      className={classes('box block', acting && 'acting', viewed && 'viewed')}
      data-anchor={`player-${playerIndex}`}
      onClick={() => onView(playerIndex)}
    >
      <BlockHead game={game} playerIndex={playerIndex} viewed={viewed} />
      <Stats game={game} playerIndex={playerIndex} />
      <div className='block-line'>
        {SLOTS.map(slot => (
          <span
            key={slot}
            className={classes('disc', usedSlots.includes(slot) && 'used')}
          >
            {SLOT_NAMES[slot]}
          </span>
        ))}
        <Rewards game={game} playerIndex={playerIndex} />
        <PlayerMarks game={game} playerIndex={playerIndex} />
      </div>
      <Tiles game={game} playerIndex={playerIndex} />
    </section>
  );
}

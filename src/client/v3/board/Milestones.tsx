import { Help, HelpMark } from '#src/client/help/Help';
import {
  milestoneAbout,
  milestoneOf,
  rewardOf,
} from '#src/client/v3/board/milestoneAbout';
import { classes, PLAYER_COLORS } from '#src/client/v3/labels';
import type { MilestoneId } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

/** A dot for every player who has met it, in seat order. */
function MetBy({ game, id }: { game: GameView; id: MilestoneId }) {
  return (
    <div className='milestone-met'>
      {game.players.map(
        ({ name, milestones }, playerIndex) =>
          milestones.includes(id) && (
            <span
              key={playerIndex}
              title={name}
              style={{ background: PLAYER_COLORS[playerIndex] }}
            />
          )
      )}
    </div>
  );
}

/** What it unlocks on top, what it asks for below the line, and who has met it. */
function MilestoneCard({ game, id }: { game: GameView; id: MilestoneId }) {
  const { name, text } = milestoneOf(id);
  const reward = rewardOf(id);
  const mine = game.you !== null && game.players[game.you].milestones.includes(id);
  return (
    <div className={classes('milestone', mine && 'mine')}>
      {mine && <span className='unlocked'>已解锁</span>}
      <Help
        topic='milestone'
        className='milestone-name'
        about={milestoneAbout(game, id)}
      >
        {reward.name}
      </Help>
      <div>{reward.text}</div>
      <hr />
      <b>条件：{name}</b>
      <div>{text}</div>
      <MetBy game={game} id={id} />
    </div>
  );
}

/** The three milestones of this game, side by side. */
export function Milestones({ game }: { game: GameView }) {
  return (
    <section className='box milestones-box'>
      <h3>
        里程碑 <HelpMark topic='milestone' />
      </h3>
      <div className='milestones'>
        {game.milestoneRow.map(id => (
          <MilestoneCard key={id} game={game} id={id} />
        ))}
      </div>
    </section>
  );
}

import { Help } from '#src/client/help/Help';
import { classes, PLAYER_COLORS } from '#src/client/v3/labels';
import { MILESTONES } from '#src/v3/data/milestones';
import { P } from '#src/v3/data/params';
import { milestoneMet } from '#src/v3/rules';
import type { MilestoneId, MilestoneSpec } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

const specs = new Map(MILESTONES.map(spec => [spec.id, spec]));

export function milestoneOf(id: MilestoneId): MilestoneSpec {
  const spec = specs.get(id);
  if (!spec) throw new Error(`No milestone ${id}`);
  return spec;
}

/** How many milestones trigger the end in this game. */
export function milestonesToEnd(game: GameView): number {
  return P.MSR_END[game.players.length];
}

function MilestoneCard({ game, id }: { game: GameView; id: MilestoneId }) {
  const { name, text } = milestoneOf(id);
  const met = game.you !== null && milestoneMet(game, game.you, id);
  return (
    <div className={classes('milestone', met && 'met')}>
      <Help
        topic='milestone'
        detail={[
          `「${name}」：${text}`,
          met
            ? '你现在满足条件，可以在自己的回合结束时拿走它。'
            : '你现在还不满足条件。',
        ]}
      >
        <strong>{name}</strong>
      </Help>{' '}
      <span className='small-text'>{P.MSR_PTS} 分</span>
      {met && <span className='chip met-badge'>你满足了</span>}
      <div className='small-text'>{text}</div>
    </div>
  );
}

/** The milestones face up, and how close each player is to ending the game. */
export function Milestones({ game }: { game: GameView }) {
  const needed = milestonesToEnd(game);
  return (
    <>
      <h3>
        <Help topic='milestone'>里程碑</Help> · 每张只有一个人能拿 ·{' '}
        <Help topic='endgame'>有人拿到第 {needed} 张就触发终局</Help>
      </h3>
      <div className='milestones'>
        {game.milestoneRow.map(id => (
          <MilestoneCard key={id} game={game} id={id} />
        ))}
        <div className='milestone-counts'>
          {game.players.map((player, index) => (
            <Help
              key={player.id}
              topic='milestone'
              className='slot'
              detail={[
                `${player.name}拿了 ${player.milestones.length} 张${player.milestones.length ? `：${player.milestones.map(id => milestoneOf(id).name).join('、')}` : ''}。`,
              ]}
            >
              <span
                className='seat-dot'
                style={{ background: PLAYER_COLORS[index] }}
              />
              {player.name} {player.milestones.length} / {needed}
            </Help>
          ))}
        </div>
      </div>
    </>
  );
}

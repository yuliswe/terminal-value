import { Help, HelpMark } from '#src/client/help/Help';
import { PLAYER_COLORS } from '#src/client/v3/labels';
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
    <div className='milestone'>
      <Help
        topic='milestone'
        className='milestone-name'
        about={{
          title: name,
          kind: `里程碑 · ${P.MSR_PTS} 分`,
          explain: [text],
          state:
            game.you === null
              ? undefined
              : [
                  met
                    ? '你现在满足条件，可以在自己的回合结束时拿走它。'
                    : '你现在还不满足条件。',
                ],
        }}
      >
        {name}
      </Help>
      <div>{text}</div>
    </div>
  );
}

/** The ones already taken, each with who has it. A new one has filled their place in the row. */
function Claimed({ game }: { game: GameView }) {
  const taken = game.players.flatMap((player, playerIndex) =>
    player.milestones.map(id => ({ id, playerIndex, name: player.name }))
  );
  if (taken.length === 0) return null;
  return (
    <div className='claimed'>
      已拿走：
      {taken.map(({ id, playerIndex, name }) => (
        <span key={id}>
          「{milestoneOf(id).name}」
          <b style={{ color: PLAYER_COLORS[playerIndex] }}>{name}</b>{' '}
        </span>
      ))}
    </div>
  );
}

/** The milestones face up, side by side, with their full conditions. */
export function Milestones({ game }: { game: GameView }) {
  return (
    <section className='box milestones-box'>
      <h3>
        里程碑{' '}
        <HelpMark
          topic='milestone'
          detail={[
            `每张只有一个人能拿，每张 ${P.MSR_PTS} 分。有人拿到第 ${milestonesToEnd(game)} 张就触发终局。`,
          ]}
        />
      </h3>
      <div className='milestones'>
        {game.milestoneRow.map(id => (
          <MilestoneCard key={id} game={game} id={id} />
        ))}
      </div>
      <Claimed game={game} />
    </section>
  );
}

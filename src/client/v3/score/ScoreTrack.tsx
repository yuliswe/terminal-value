import { Help, HelpMark } from '#src/client/help/Help';
import { plain, PLAYER_COLORS } from '#src/client/v3/labels';
import { scoreDetail } from '#src/client/v3/score/score';
import { tokenSpots } from '#src/client/v3/score/tokenSpots';
import type { ScoreLine } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

const MIN_TRACK = 100;
const TRACK_STEP = 50;

/** 你 for the viewer; for the others the first or else the last character of the name. */
function tokenLabels(game: GameView): string[] {
  const names = game.players.map(player => player.name.trim());
  const unique = (pick: (name: string) => string, index: number): boolean =>
    names.filter(name => pick(name) === pick(names[index])).length === 1;
  const first = (name: string): string => name.charAt(0);
  const last = (name: string): string => name.slice(-1);
  return names.map((name, index) => {
    if (index === game.you) return '你';
    if (unique(first, index)) return first(name);
    return unique(last, index) ? last(name) : `${index + 1}`;
  });
}

function trackEnd(lines: ScoreLine[]): number {
  const top = Math.max(...lines.map(line => line.total));
  return Math.max(MIN_TRACK, Math.ceil((top + 1) / TRACK_STEP) * TRACK_STEP);
}

function tickStep(end: number): number {
  if (end <= 100) return 25;
  if (end <= 200) return 50;
  if (end <= 400) return 100;
  return end <= 1000 ? 200 : 500;
}

function Tokens({ game, end }: { game: GameView; end: number }) {
  const spots = tokenSpots(
    game.scores.map(line => line.total),
    end
  );
  const labels = tokenLabels(game);
  return (
    <div className='rail-tokens'>
      {game.scores.map((line, index) => (
        <Help
          key={index}
          topic='scoreTrack'
          className='rail-token'
          title={`${game.players[index].name} ${plain(line.total)} 分`}
          detail={scoreDetail(game, line)}
          style={{
            left: `${spots[index]}%`,
            background: PLAYER_COLORS[index],
          }}
        >
          {labels[index]}
        </Help>
      ))}
    </div>
  );
}

function Ticks({ end }: { end: number }) {
  const step = tickStep(end);
  const count = Math.floor(end / step) + 1;
  return (
    <div className='rail-ticks'>
      {Array.from({ length: count }, (_, tick) => tick * step).map(tick => (
        <span key={tick} style={{ left: `${(tick / end) * 100}%` }}>
          {tick}
        </span>
      ))}
    </div>
  );
}

/** Everyone's score as the table stands now, as tokens on one track. */
export function ScoreTrack({ game }: { game: GameView }) {
  const end = trackEnd(game.scores);
  return (
    <section className='box score-track'>
      <h3>
        计分轨 <HelpMark topic='scoreTrack' />
      </h3>
      <div className='rail'>
        <Tokens game={game} end={end} />
        <div className='rail-line' />
        <Ticks end={end} />
      </div>
    </section>
  );
}

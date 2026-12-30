import { Help, HelpMark } from '#src/client/help/Help';
import { PLAYER_COLORS } from '#src/client/v3/labels';
import { scoreAbout } from '#src/client/v3/score/score';
import { tokenSpots } from '#src/client/v3/score/tokenSpots';
import { P } from '#src/v3/data/params';
import type { ScoreLine } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

const TRACK_STEP = 50;
/** Percent of the track the words at the score line take up to their left. */
const LINE_WORDS = 27;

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

/** The score that ends the game in the year somebody reaches it. */
function scoreLineOf(game: GameView): number {
  return P.END_SCORE[game.players.length];
}

/** The track ends at the score line, and further on only once somebody is past it. */
function trackEnd(lines: ScoreLine[], scoreLine: number): number {
  const top = Math.max(...lines.map(line => line.total));
  return top <= scoreLine
    ? scoreLine
    : Math.ceil((top + 1) / TRACK_STEP) * TRACK_STEP;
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
          about={scoreAbout(game, line)}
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

/** The mark of the score line. Its words end at the mark, so they stay on the track. */
function LineTick({ scoreLine, end }: { scoreLine: number; end: number }) {
  return (
    <Help
      topic='endgame'
      className='line-tick'
      about={{
        title: `分数线 ${scoreLine}`,
        kind: '计分轨',
        explain: [
          `某一年财年结算之后，有人的资产组合价值达到 ${scoreLine}，游戏就在这一年结束。没人达到就打满 ${P.YEARS} 年。`,
        ],
      }}
      style={{ right: `${100 - (scoreLine / end) * 100}%` }}
    >
      分数线 {scoreLine}
    </Help>
  );
}

function Ticks({ end, scoreLine }: { end: number; scoreLine: number }) {
  const step = tickStep(end);
  const count = Math.floor(end / step) + 1;
  const at = (scoreLine / end) * 100;
  // A number under the words of the score line could not be read.
  const free = (tick: number): boolean => {
    const spot = (tick / end) * 100;
    return spot < at - LINE_WORDS || spot > at + 5;
  };
  const ticks = Array.from({ length: count }, (_, tick) => tick * step);
  return (
    <div className='rail-ticks'>
      <LineTick scoreLine={scoreLine} end={end} />
      {ticks.filter(free).map(tick => (
        <span key={tick} style={{ left: `${(tick / end) * 100}%` }}>
          {tick}
        </span>
      ))}
    </div>
  );
}

/** Everyone's score as the table stands now, as tokens on one track. */
export function ScoreTrack({ game }: { game: GameView }) {
  const scoreLine = scoreLineOf(game);
  const end = trackEnd(game.scores, scoreLine);
  return (
    <section className='box score-track'>
      <h3>
        计分轨 <HelpMark topic='scoreTrack' />
      </h3>
      <div className='rail'>
        <Tokens game={game} end={end} />
        <div className='rail-line' />
        <Ticks end={end} scoreLine={scoreLine} />
      </div>
    </section>
  );
}

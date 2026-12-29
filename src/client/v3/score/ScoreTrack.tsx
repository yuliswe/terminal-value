import { Help } from '#src/client/help/Help';
import { classes, plain, PLAYER_COLORS } from '#src/client/v3/labels';
import { placeOf, ranked, scoreDetail } from '#src/client/v3/score/score';
import type { ScoreLine } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

/** Tokens closer together than this share of the track would overlap. */
const TOKEN_GAP = 9;
const LEVEL_HEIGHT = 26;
const MIN_TRACK = 100;
const TRACK_STEP = 50;

/** One character per player; two when the first characters collide. */
function tokenLabels(names: string[]): string[] {
  const firsts = names.map(name => name.charAt(0));
  return names.map((name, index) => {
    const unique = firsts.filter(first => first === firsts[index]).length === 1;
    return unique ? firsts[index] : `${firsts[index]}${name.slice(-1)}`;
  });
}

function trackEnd(lines: ScoreLine[]): number {
  const top = Math.max(...lines.map(line => line.total));
  return Math.max(MIN_TRACK, Math.ceil((top + 1) / TRACK_STEP) * TRACK_STEP);
}

function tickStep(end: number): number {
  if (end <= 200) return 25;
  if (end <= 400) return 50;
  return end <= 800 ? 100 : 200;
}

/** Where each token sits along the track, in percent. */
function positions(lines: ScoreLine[], end: number): number[] {
  return lines.map(
    line => (Math.max(0, Math.min(end, line.total)) / end) * 100
  );
}

/** Tokens that would overlap move down a row, lowest score first. */
function tokenLevels(spots: number[]): number[] {
  const order = spots
    .map((_, index) => index)
    .sort((a, b) => spots[a] - spots[b]);
  const lastOnLevel: number[] = [];
  const levels = spots.map(() => 0);
  for (const index of order) {
    const free = lastOnLevel.findIndex(
      last => spots[index] - last >= TOKEN_GAP
    );
    const level = free < 0 ? lastOnLevel.length : free;
    lastOnLevel[level] = spots[index];
    levels[index] = level;
  }
  return levels;
}

function Tokens({ game, end }: { game: GameView; end: number }) {
  const spots = positions(game.scores, end);
  const levels = tokenLevels(spots);
  const labels = tokenLabels(game.players.map(player => player.name));
  const rows = Math.max(...levels) + 1;
  return (
    <div className='rail-tokens' style={{ height: rows * LEVEL_HEIGHT }}>
      {game.scores.map((line, index) => (
        <Help
          key={index}
          topic='scoreTrack'
          className={classes('rail-token', index === game.you && 'you')}
          detail={scoreDetail(game, line)}
          style={{
            left: `${spots[index]}%`,
            top: levels[index] * LEVEL_HEIGHT,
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

function Standings({ game }: { game: GameView }) {
  return (
    <div className='standings'>
      {ranked(game.scores).map(line => (
        <Help
          key={line.playerIndex}
          topic='scoreTrack'
          className={classes('standing', line.playerIndex === game.you && 'you')}
          detail={scoreDetail(game, line)}
        >
          <span
            className='seat-dot'
            style={{ background: PLAYER_COLORS[line.playerIndex] }}
          />
          {placeOf(game.scores, line.playerIndex)}.{' '}
          {game.players[line.playerIndex].name} <b>{plain(line.total)}</b>
        </Help>
      ))}
    </div>
  );
}

/** Everyone's score as the table stands now, as tokens on one track. */
export function ScoreTrack({ game }: { game: GameView }) {
  const end = trackEnd(game.scores);
  return (
    <div className='score-track'>
      <div className='score-track-head'>
        <Help topic='scoreTrack'>计分轨</Help>
        <span className='muted'>
          {game.phase === 'finished'
            ? ' · 最终分数'
            : ' · 如果现在结束，每人的分数'}
        </span>
      </div>
      <div className='rail'>
        <Tokens game={game} end={end} />
        <div className='rail-line' />
        <Ticks end={end} />
      </div>
      <Standings game={game} />
    </div>
  );
}

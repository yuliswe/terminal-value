import { Help } from '#src/client/help/Help';
import { classes, INDUSTRY_CLASS } from '#src/client/v3/labels';
import { INDUSTRY_NAME, TRAITS } from '#src/v3/data/names';
import { P } from '#src/v3/data/params';
import { INDUSTRIES } from '#src/v3/rules';
import type { Industry } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

const CELLS = Array.from(
  { length: (P.MMAX - P.MMIN) / P.MSTEP + 1 },
  (_, cell) => P.MMIN + cell * P.MSTEP
);

function gapLine(game: GameView, industry: Industry): string {
  if (game.trigger !== null) return '终局已经触发，倍数不再变动。';
  const gap = game.multiples[industry] - game.bases[industry];
  if (gap === 0) return '它正在基准上，均值回归不会移动它。';
  return gap > 0
    ? '它比基准高：年末均值回归让它 −1 格。增发拿两倍售价基数。'
    : '它比基准低：年末均值回归让它 +1 格。这个行业再投资每格多付 2，增发拿不到售价基数那一份。';
}

function TrackRow({ game, industry }: { game: GameView; industry: Industry }) {
  const multiple = game.multiples[industry];
  const base = game.bases[industry];
  const name = INDUSTRY_NAME[industry];
  return (
    <div className='track-line'>
      <Help
        topic='multiple'
        className='track-row'
        detail={[
          `${name}现在的行业倍数是 ×${multiple}，基准是 ×${base}。`,
          gapLine(game, industry),
        ]}
      >
        <span className={`track-name ${INDUSTRY_CLASS[industry]}`}>{name}</span>
        {CELLS.map(cell => (
          <span
            key={cell}
            className={classes(
              'track-cell',
              cell === multiple && 'here',
              cell === base && 'base'
            )}
          >
            ×{cell}
          </span>
        ))}
      </Help>
      <Help
        topic='trait'
        className='trait'
        detail={[`${TRAITS[industry].name}：${TRAITS[industry].text}`]}
      >
        {TRAITS[industry].name}
      </Help>
    </div>
  );
}

/** The six industry multiples with their baselines, and each industry's own trait. */
export function MultipleTrack({ game }: { game: GameView }) {
  return (
    <div className='track'>
      {INDUSTRIES.map(industry => (
        <TrackRow key={industry} game={game} industry={industry} />
      ))}
      <div className='muted small-text'>
        <Help topic='multiple'>行业倍数</Help>
        ：深色是当前倍数，虚线框是基准。收购 +1 格，出售 −1 格。
      </div>
    </div>
  );
}

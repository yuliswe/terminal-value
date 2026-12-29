import { Help, HelpMark } from '#src/client/help/Help';
import { FIGURES } from '#src/client/help/text/things';
import { ReportBadges } from '#src/client/v3/board/ReportBadges';
import { classes, INDUSTRY_CLASS, MULTIPLES } from '#src/client/v3/labels';
import { revealedText } from '#src/client/v3/reports';
import { INDUSTRY_NAME, TRAITS } from '#src/v3/data/names';
import { INDUSTRIES } from '#src/v3/rules';
import type { Industry } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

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
  const trait = TRAITS[industry];
  return (
    <div className='track-line'>
      <Help
        topic='trait'
        className={`track-name ${INDUSTRY_CLASS[industry]}`}
        about={{
          title: trait.name,
          kind: `行业特性 · ${name}`,
          explain: [trait.text],
        }}
      >
        {name}
      </Help>
      <Help
        topic='multiple'
        className='track-row'
        about={{
          title: `${name}的行业倍数`,
          kind: '行业倍数',
          explain: [FIGURES.multiple],
          state: [
            `${name}现在的行业倍数是 ×${multiple}，基准是 ×${base}。`,
            gapLine(game, industry),
          ],
        }}
      >
        {MULTIPLES.map(cell => (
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
      <ReportBadges game={game} industry={industry} />
    </div>
  );
}

/** The six industry multiples with their baselines. An industry's name opens its trait. */
export function MultipleTrack({ game }: { game: GameView }) {
  const revealed = revealedText(game);
  return (
    <section className='box track' data-anchor='track'>
      <h3>
        行业倍数 <HelpMark topic='multiple' />
      </h3>
      {INDUSTRIES.map(industry => (
        <TrackRow key={industry} game={game} industry={industry} />
      ))}
      {revealed && (
        <Help topic='report' className='plain revealed'>
          {revealed}
        </Help>
      )}
    </section>
  );
}

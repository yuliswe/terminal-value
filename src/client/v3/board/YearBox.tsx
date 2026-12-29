import type { About } from '#src/client/help/about';
import { Help, HelpMark } from '#src/client/help/Help';
import { SETTLEMENT_STEPS } from '#src/client/help/settlementSteps';
import { APPETITE_ABOUT } from '#src/client/help/text/things';
import { lastingEffects, moodText } from '#src/client/v3/board/macro';
import { roundOf } from '#src/client/v3/waiting';
import { macroOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import type { GameView } from '#src/v3/view';

/** Where the year stands: which round of actions, or what is going on instead. */
function stageText(game: GameView): string {
  if (game.phase === 'founding') return '选创始公司';
  if (game.phase === 'finished') return '已结束';
  if (game.settlement) {
    const { step } = game.settlement;
    const name = SETTLEMENT_STEPS[step - 1]?.name;
    return name ? `财年结算 · ${step} ${name}` : '财年结算';
  }
  if (game.trigger !== null) return '终局 · 最后一轮';
  return `第 ${roundOf(game)} 轮`;
}

function stageDetail(game: GameView): string[] {
  const start = `今年的起始玩家是 ${game.players[game.startIndex].name}。`;
  if (game.trigger !== null)
    return [
      `${game.players[game.trigger].name} 触发了终局。其他人各再做一个行动，然后算分。`,
    ];
  return [start, `每年每人轮流做 ${P.NACT} 个行动，一轮一个。`];
}

function Year({ game }: { game: GameView }) {
  return (
    <div className='year'>
      <Help
        topic='year'
        className='plain'
        detail={[`现在是第 ${game.year} 年，一局最多 ${P.YEARS} 年。`]}
      >
        年份{' '}
        <strong>
          {game.year} / {P.YEARS}
        </strong>
      </Help>
      <Help
        topic={game.settlement ? 'settlement' : 'turn'}
        className='year-stage'
        detail={stageDetail(game)}
      >
        {stageText(game)}
      </Help>
    </div>
  );
}

function macroAbout(game: GameView): About {
  const spec = macroOf(game.macro);
  const appetite = APPETITE_ABOUT[spec.appetite];
  return {
    title: spec.name,
    english: spec.english,
    kind: `宏观牌 · 第 ${game.year} 年`,
    explain: [
      { label: '今年', text: spec.textNow },
      ...(appetite ? [{ label: '风险偏好', text: appetite }] : []),
      { label: '从此', text: spec.textLasting },
    ],
    state: lastingEffects(game).map(effect => `以前的宏观牌仍在生效：${effect}`),
  };
}

/** The year, and this year's macro card with what it does now and from now on. */
export function YearBox({ game }: { game: GameView }) {
  const spec = macroOf(game.macro);
  const lasting = lastingEffects(game);
  return (
    <section className='box year-box'>
      <Year game={game} />
      <div className='macro-name'>
        <Help topic='macro' className='macro-card' about={macroAbout(game)}>
          {spec.name}
        </Help>
        <span className='muted'>{spec.english}</span>
        <HelpMark
          topic='macro'
          detail={[
            '风险偏好印在宏观牌上，只管今年，只影响初创期公司。追捧：付一次再投资走两格。避险：财年结算时不能再投资，经营里的加速仍然可以用。',
            '利率由「加息」和「降息」改变，一直留到翻出另一张。高利率：每个债务标记每年多付 1 利息。低利率：少付 1。',
          ]}
        />
      </div>
      <div>
        <b>今年：</b>
        {spec.textNow}
        {moodText(spec.appetite)}
      </div>
      <div>
        <b>从此：</b>
        {spec.textLasting}
      </div>
      {lasting.length > 0 && (
        <div className='lasting'>
          <b>仍在生效：</b>
          {lasting.join('')}
        </div>
      )}
    </section>
  );
}

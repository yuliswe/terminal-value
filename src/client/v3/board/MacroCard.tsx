import { Help } from '#src/client/help/Help';
import { macroOf } from '#src/v3/cards';
import type { GameView } from '#src/v3/view';

const APPETITES: Record<number, { name: string; look: string; text: string }> = {
  1: {
    name: '追捧',
    look: 'hot',
    text: '今年初创期公司付一次再投资走两格。',
  },
  0: { name: '正常', look: '', text: '今年风险偏好没有影响。' },
  [-1]: {
    name: '避险',
    look: 'cold',
    text: '今年财年结算时初创期公司不能再投资。经营里的加速仍然可以用。',
  },
};

const RATES: Record<number, { name: string; text: string }> = {
  1: { name: '高利率', text: '每个债务标记每年多付 1 利息，直到翻出「降息」。' },
  0: { name: '利率正常', text: '债务利息没有加减。' },
  [-1]: {
    name: '低利率',
    text: '每个债务标记每年少付 1 利息，直到翻出「加息」。',
  },
};

/** Effects of earlier macro cards that still hold. */
function LastingEffects({ game }: { game: GameView }) {
  const rate = RATES[game.rate];
  return (
    <div className='lasting'>
      <Help topic='rate' className='chip' detail={[`${rate.name}：${rate.text}`]}>
        {rate.name}
      </Help>
      {game.taxCredit && (
        <Help
          topic='macro'
          className='chip'
          detail={['投资抵免：所有人每家公司每年的再投资 −2，最低 1。']}
        >
          投资抵免
        </Help>
      )}
      {game.regulation && (
        <Help
          topic='debt'
          className='chip'
          detail={['金融监管：放债务标记的门槛提高 2 点现金流。']}
        >
          金融监管
        </Help>
      )}
    </div>
  );
}

export function MacroCard({ game }: { game: GameView }) {
  const spec = macroOf(game.macro);
  const appetite = APPETITES[spec.appetite];
  return (
    <div className='macro'>
      <div className='macro-head'>
        <Help
          topic='macro'
          detail={[`今年是「${spec.name}」（${spec.english}）。`]}
        >
          今年的宏观牌
        </Help>
        <Help
          topic='appetite'
          className={`chip appetite ${appetite.look}`}
          detail={[`${appetite.name}：${appetite.text}`]}
        >
          {appetite.name}
        </Help>
      </div>
      <div>
        <strong>{spec.name}</strong>{' '}
        <span className='muted small-text'>{spec.english}</span>
      </div>
      <div>
        <b>今年：</b>
        {spec.textNow}
      </div>
      <div>
        <b>从此：</b>
        {spec.textLasting}
      </div>
      <LastingEffects game={game} />
    </div>
  );
}

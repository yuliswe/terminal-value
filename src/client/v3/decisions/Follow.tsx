import { HelpMark } from '#src/client/help/Help';
import type { DecisionProps } from '#src/client/v3/decisions/form';
import { optionsOf } from '#src/client/v3/options';
import { claimText, stakeLines } from '#src/client/v3/reports';
import { INDUSTRY_NAME } from '#src/v3/data/names';
import { P } from '#src/v3/data/params';
import { pooled } from '#src/v3/reports';

function StakeButtons({ game, send }: Pick<DecisionProps<'follow'>, 'game' | 'send'>) {
  const options = optionsOf(game, 'follow');
  return (
    <div className='row'>
      {P.STAKES.map(stake => {
        const option = options.find(({ amount }) => amount === stake);
        return (
          <button
            key={stake}
            className='primary'
            disabled={!option}
            onClick={() => option && send(option, `跟 ${stake}`)}
          >
            跟 {stake}
          </button>
        );
      })}
      <button onClick={() => send({ kind: 'follow', amount: null }, '不跟')}>
        不跟
      </button>
    </div>
  );
}

/** Another player has put a card face down as a report: put money on it, or stay out. */
export function Follow({ game, me, decision, send }: DecisionProps<'follow'>) {
  const report = game.reports[decision.reportIndex];
  const { opener, industry } = report;
  return (
    <div className='form'>
      <h4>
        {game.players[opener].name} 扣了一张牌，说是{claimText(report)}。跟不跟？{' '}
        <HelpMark topic='report' />
      </h4>
      <ul className='money-list'>
        {stakeLines(game, report).map(line => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p>
        牌上一共 {pooled(report)}，{INDUSTRY_NAME[industry]}倍数现在 ×
        {game.multiples[industry]}
        <br />
        你有 {game.players[me].cash} 现金。每人只答一次。
      </p>
      <StakeButtons game={game} send={send} />
    </div>
  );
}

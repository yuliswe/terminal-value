import { SIDE_NAMES } from '#src/client/game/labels';
import { cardName } from '#src/game/cards';
import type { GameResult, GameView } from '#src/game/types';

/** The four rows of the score sheet: the same order as a DCF. */
export function ScoreBoard({
  game,
  result,
  canReset,
  onReset,
}: {
  game: GameView;
  result: GameResult;
  canReset: boolean;
  onReset: () => void;
}) {
  const lines = [...result.scores].sort((a, b) => b.total - a.total);
  return (
    <section className='scores'>
      <h2>
        游戏结束 ·{' '}
        {result.winners.map(index => game.players[index].name).join('、')} 获胜
      </h2>
      <div className='score-grid'>
        {lines.map(line => {
          const valuation = line.companies.reduce(
            (sum, company) => sum + company.value,
            0
          );
          const marketScored = line.valuation === 'market';
          return (
            <div className='score-card' key={line.playerIndex}>
              <h3>
                {game.players[line.playerIndex].name}
                <span className='chip phil'>{SIDE_NAMES[line.valuation]}</span>
              </h3>
              <div className='score-row'>
                <span>① 预测期现金流（手里的现金）</span>
                <b>{line.cash}</b>
              </div>
              <div className='score-row'>
                <span>② {marketScored ? '市场定价' : '终值'}</span>
                <b>{valuation + line.crossHoldings}</b>
              </div>
              {line.companies.map(company => (
                <div className='score-row sub' key={company.cardId}>
                  <span>
                    {cardName(company.cardId)}{' '}
                    {company.atCost
                      ? '今年新购，按付出的现金'
                      : `现金流 ${company.cashFlow} × ${company.multiple}`}
                  </span>
                  <span>{company.value}</span>
                </div>
              ))}
              {line.crossHoldings > 0 && (
                <div className='score-row sub'>
                  <span>交叉持股</span>
                  <span>{line.crossHoldings}</span>
                </div>
              )}
              <div className='score-row'>
                <span>
                  ③ 债务 {line.debt} 个、稀释 {line.dilution} 个，每个 −10
                </span>
                <b>−{(line.debt + line.dilution) * 10}</b>
              </div>
              <div className='score-row'>
                <span>④ 里程碑</span>
                <b>{line.milestonePoints}</b>
              </div>
              <div className='score-row total'>
                <span>总分</span>
                <b>{line.total}</b>
              </div>
            </div>
          );
        })}
      </div>
      {canReset && (
        <button className='primary' onClick={onReset}>
          回到房间，再来一局
        </button>
      )}
    </section>
  );
}

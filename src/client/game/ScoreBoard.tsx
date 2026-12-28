import { SIDE_NAMES, signed } from '#src/client/game/labels';
import { Help } from '#src/client/help/Help';
import { cardName } from '#src/game/cards';
import { DEBT_PENALTY, DILUTION_PENALTY } from '#src/game/constants';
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
        {result.winners.map(index => game.players[index].name).join('、')} 获胜{' '}
        <Help topic='scoring' className='small-text'>
          分数怎么算
        </Help>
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
                <Help topic='philosophy' className='chip phil'>
                  {SIDE_NAMES[line.valuation]}
                </Help>
              </h3>
              <div className='score-row'>
                <Help topic='cash'>① 预测期现金流（手里的现金）</Help>
                <b>{line.cash}</b>
              </div>
              <div className='score-row'>
                <Help
                  topic='scoring'
                  detail={[
                    marketScored
                      ? '这位玩家是市场定价派：每家公司按 现金流 × 行业倍数 算。'
                      : '这位玩家按终值算：每家公司按 现金流 × 终值倍数 算。',
                  ]}
                >
                  ② {marketScored ? '市场定价' : '终值'}
                </Help>
                <b>{valuation + line.crossHoldings}</b>
              </div>
              {line.companies.map(company => (
                <div className='score-row sub' key={company.cardId}>
                  <span>
                    {cardName(company.cardId)}{' '}
                    {company.atCost ? (
                      <Help topic='lockup'>今年新购，按付出的现金</Help>
                    ) : (
                      `现金流 ${company.cashFlow} × ${company.multiple}`
                    )}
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
                  ③ <Help topic='debt'>债务</Help> {line.debt} 个、
                  <Help topic='dilution'>稀释</Help> {line.dilution} 个
                </span>
                <b>
                  {signed(
                    -(
                      line.debt * DEBT_PENALTY +
                      line.dilution * DILUTION_PENALTY
                    )
                  )}
                </b>
              </div>
              <div className='score-row'>
                <Help topic='milestone'>④ 里程碑</Help>
                <b>{line.milestonePoints}</b>
              </div>
              <div className='score-row total'>
                <Help topic='scoring'>总分</Help>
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

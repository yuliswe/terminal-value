import { Help } from '#src/client/help/Help';
import type { HelpTopicId } from '#src/client/help/topics';
import { plain, signed } from '#src/client/v3/labels';
import {
  companySum,
  grossValue,
  placeOf,
  ranked,
  rowName,
  type ScoreRows,
  scoreRows,
  shownRows,
  winnersText,
} from '#src/client/v3/score/score';
import { companyOf } from '#src/v3/cards';
import type { ScoreLine } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

const ROW_TOPICS: Record<keyof ScoreRows, HelpTopicId> = {
  value: 'risk',
  dilution: 'dilution',
  debt: 'debt',
  bonus: 'philosophy',
  reorg: 'reorg',
};

function CompanyRows({ game, line }: { game: GameView; line: ScoreLine }) {
  return (
    <>
      {line.companies.map(company => (
        <div className='score-row sub' key={company.cardId}>
          <span>
            {companyOf(company.cardId).name} {companySum(company)}
          </span>
          <span>{grossValue(game, line.playerIndex, company)}</span>
        </div>
      ))}
    </>
  );
}

function PlayerSheet({ game, line }: { game: GameView; line: ScoreLine }) {
  const rows = scoreRows(game, line);
  return (
    <div className='score-card'>
      <h3>
        {placeOf(game.scores, line.playerIndex)}.{' '}
        {game.players[line.playerIndex].name}
      </h3>
      {shownRows(rows).map(row => (
        <div key={row}>
          <div className='score-row'>
            <Help topic={ROW_TOPICS[row]}>{rowName(row, line)}</Help>
            <b>{row === 'value' ? rows[row] : signed(rows[row])}</b>
          </div>
          {row === 'value' && <CompanyRows game={game} line={line} />}
        </div>
      ))}
      <div className='score-row total'>
        <Help topic='scoring'>资产组合价值</Help>
        <b>{plain(line.total)}</b>
      </div>
      <div className='score-row sub tie-break'>
        <span>
          <Help topic='cash'>现金 {line.cash}</Help>（不算分，平分时比它）
        </span>
      </div>
    </div>
  );
}

/** The final score sheets, in the order of a DCF valuation. */
export function ScoreSheet({
  game,
  canReset,
  onReset,
}: {
  game: GameView;
  canReset: boolean;
  onReset: () => void;
}) {
  return (
    <section className='scores'>
      <h2>
        {winnersText(game)} 获胜{' '}
        <Help topic='scoring' className='small-text'>
          分数怎么算
        </Help>
      </h2>
      <div className='score-grid'>
        {ranked(game.scores).map(line => (
          <PlayerSheet key={line.playerIndex} game={game} line={line} />
        ))}
      </div>
      {canReset && (
        <button className='primary' onClick={onReset}>
          回到房间，再来一局
        </button>
      )}
    </section>
  );
}

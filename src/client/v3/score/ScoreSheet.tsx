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
} from '#src/client/v3/score/score';
import { companyOf } from '#src/v3/cards';
import type { ScoreLine } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

const ROW_TOPICS: Record<keyof ScoreRows, HelpTopicId> = {
  cash: 'cash',
  value: 'risk',
  dilution: 'dilution',
  debt: 'debt',
  milestones: 'milestone',
  bonus: 'philosophy',
  owed: 'default',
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
            <b>{row === 'cash' || row === 'value' ? rows[row] : signed(rows[row])}</b>
          </div>
          {row === 'value' && <CompanyRows game={game} line={line} />}
        </div>
      ))}
      <div className='score-row total'>
        <Help topic='scoring'>股权价值</Help>
        <b>{plain(line.total)}</b>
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
  const winners = game.players.filter(
    (_, index) => placeOf(game.scores, index) === 1
  );
  return (
    <section className='scores'>
      <h2>
        游戏结束 · {winners.map(player => player.name).join('、')} 获胜{' '}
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

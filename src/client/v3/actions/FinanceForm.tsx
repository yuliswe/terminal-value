import { Help, HelpMark } from '#src/client/help/Help';
import type { FormProps } from '#src/client/v3/actions/form';
import { optionsOf } from '#src/client/v3/options';
import { dilutionCost } from '#src/client/v3/table';
import { companyOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import {
  debtProceeds,
  equityProceeds,
  interestPerMarker,
} from '#src/v3/rules';
import type { Holding } from '#src/v3/types';

function CompanyRow({
  game,
  me,
  send,
  holding,
}: FormProps & { holding: Holding }) {
  const { cardId } = holding;
  const { name } = companyOf(cardId);
  const player = game.players[me];
  const mine = (option: { cardId: string }): boolean => option.cardId === cardId;
  const [debt] = optionsOf(game, 'issueDebt').filter(mine);
  const [equity] = optionsOf(game, 'issueEquity').filter(mine);
  const [repay] = optionsOf(game, 'repay').filter(mine);
  if (!debt && !equity && !repay) return null;
  const loan = debtProceeds(game, player);
  const raised = equityProceeds(game, player, holding);
  return (
    <div className='form-row'>
      <span className='row-name'>
        <strong>{name}</strong>
        {debt && (
          <span className='row-note'>
            发债：每年付利息 {interestPerMarker(game, player, holding)}，终局 −
            {P.DEBT} 分
          </span>
        )}
        {equity && (
          <span className='row-note'>
            增发：终值倍数 −{P.DIL_TM}，按现在的样子终局少{' '}
            {dilutionCost(game, player, holding, { diluted: true })} 分
          </span>
        )}
      </span>
      {debt && (
        <button onClick={() => send(debt, `在「${name}」上发债，得 ${loan}`)}>
          发债得 {loan}
        </button>
      )}
      {equity && (
        <button onClick={() => send(equity, `在「${name}」上增发，得 ${raised}`)}>
          增发得 {raised}
        </button>
      )}
      {repay && (
        <button onClick={() => send(repay, `还掉「${name}」上的 1 个债务标记`)}>
          还债付 {P.DEBT}
        </button>
      )}
    </div>
  );
}

export function FinanceForm(props: FormProps) {
  const { game, me } = props;
  return (
    <div className='form'>
      <h4>
        融资：发债或增发二选一，同时可以还债 <HelpMark topic='finance' />
      </h4>
      {game.players[me].holdings.map(holding => (
        <CompanyRow key={holding.cardId} {...props} holding={holding} />
      ))}
      <p className='muted small-text'>
        没列出来的公司现在不能融资。<Help topic='debt'>发债的条件</Help> ·{' '}
        <Help topic='dilution'>增发的条件</Help>
      </p>
    </div>
  );
}

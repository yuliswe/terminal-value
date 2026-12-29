import { HelpMark } from '#src/client/help/Help';
import type { DecisionProps } from '#src/client/v3/decisions/form';
import { plain } from '#src/client/v3/labels';
import { optionsOf } from '#src/client/v3/options';
import { companyOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import {
  cashFlowOf,
  debtProceeds,
  findHolding,
  interestPerMarker,
  liquidationValue,
  terminalValue,
} from '#src/v3/rules';

export function Lender({ game, me, send, ask }: DecisionProps<'lender'>) {
  const player = game.players[me];
  const loan = debtProceeds(game, player);
  return (
    <div className='form'>
      <h4>
        授信：可以立即发债一次，不占行动，得 {loan} 现金{' '}
        <HelpMark topic='debt' />
      </h4>
      {optionsOf(game, 'lender').map(option => {
        const holding = option.cardId && findHolding(player, option.cardId);
        if (!holding) return null;
        const { name } = companyOf(holding.cardId);
        return (
          <div className='form-row' key={holding.cardId}>
            <span className='row-name'>
              <strong>{name}</strong>
              <span className='row-note'>
                每年付利息 {interestPerMarker(game, player, holding)}，终局 −
                {P.DEBT} 分
              </span>
            </span>
            <button
              onClick={() => ask(option, `在「${name}」上发债，得 ${loan}`, '用掉授信')}
            >
              在它上面发债
            </button>
          </div>
        );
      })}
      <div className='row form-end'>
        <button onClick={() => send({ kind: 'lender', cardId: null }, '不发债')}>
          不发债
        </button>
      </div>
    </div>
  );
}

export function Spinout({ game, ask }: DecisionProps<'spinout'>) {
  return (
    <div className='form'>
      <h4>
        技术转让：给你另一家公司放 1 个效率标记，现金流 +2{' '}
        <HelpMark topic='efficiency' />
      </h4>
      <div className='row'>
        {optionsOf(game, 'spinout').map(option => {
          const { name } = companyOf(option.cardId);
          return (
            <button
              key={option.cardId}
              onClick={() => ask(option, `效率标记放在「${name}」上`, '标记放下就不动了')}
            >
              放在 {name} 上
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Step 6: something has to go until the balance is square. */
export function Default({ game, me, ask }: DecisionProps<'default'>) {
  const player = game.players[me];
  return (
    <div className='form'>
      <h4>
        违约：你还差 {-player.cash} 现金，必须清算公司，直到付清{' '}
        <HelpMark topic='default' />
      </h4>
      {optionsOf(game, 'default').map(option => {
        const holding = findHolding(player, option.cardId);
        if (!holding) return null;
        const { name } = companyOf(option.cardId);
        const fetched = liquidationValue(player, holding);
        const debt = P.DEBT * holding.debt;
        return (
          <div className='form-row' key={option.cardId}>
            <span className='row-name'>
              <strong>{name}</strong>
              <span className='row-note'>
                现金流 {plain(cashFlowOf(player, holding))}，终局值{' '}
                {terminalValue(game, player, holding).value} 分
                {debt > 0 && `，到手的钱先还债 ${debt}`}
              </span>
            </span>
            <button
              onClick={() =>
                ask(option, `清算「${name}」，得 ${fetched}`, '公司会离场')
              }
            >
              清算得 {fetched}
            </button>
          </div>
        );
      })}
    </div>
  );
}

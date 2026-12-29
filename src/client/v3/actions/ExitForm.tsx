import { Help, HelpMark } from '#src/client/help/Help';
import type { FormProps } from '#src/client/v3/actions/form';
import { optionsOf } from '#src/client/v3/options';
import { companyOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { isLocked } from '#src/v3/exit';
import { liquidationValue, salePrice, terminalValue } from '#src/v3/rules';
import type { Holding } from '#src/v3/types';

function RowNotes({ game, me, holding }: Omit<FormProps, 'send'> & { holding: Holding }) {
  const player = game.players[me];
  const { value } = terminalValue(game, player, holding);
  return (
    <span className='row-note'>
      留着的话，按现在的样子终局值 {value} 分
      {holding.debt > 0 && `。到手的钱先还债 ${P.DEBT * holding.debt}`}
      {holding.pillMarkers > 0 && (
        <>
          。<Help topic='pill'>有 {holding.pillMarkers} 个毒丸标记，不能出售</Help>
        </>
      )}
      {isLocked(player, holding) && (
        <>
          。<Help topic='lockup'>今年新购，还在锁定期</Help>
        </>
      )}
    </span>
  );
}

function CompanyRow({
  game,
  me,
  send,
  holding,
}: FormProps & { holding: Holding }) {
  const { cardId } = holding;
  const { name } = companyOf(cardId);
  const player = game.players[me];
  const sales = optionsOf(game, 'sell').filter(o => o.cardId === cardId);
  const closures = optionsOf(game, 'liquidate').filter(o => o.cardId === cardId);
  return (
    <div className='form-row'>
      <span className='row-name'>
        <strong>{name}</strong>
        <RowNotes game={game} me={me} holding={holding} />
      </span>
      {sales.map(option => {
        const price = salePrice(game, player, holding, option.controlPremium);
        const how = option.controlPremium ? '打「控制权溢价」，' : '';
        return (
          <button
            key={how}
            onClick={() => send(option, `${how}出售「${name}」，得 ${price}`)}
          >
            {how}出售得 {price}
          </button>
        );
      })}
      {closures.map(option => {
        const value = liquidationValue(player, holding);
        return (
          <button
            key='liquidate'
            onClick={() => send(option, `清算「${name}」，得 ${value}`)}
          >
            清算得 {value}
          </button>
        );
      })}
    </div>
  );
}

export function ExitForm(props: FormProps) {
  const { game, me } = props;
  const { holdings } = game.players[me];
  return (
    <div className='form'>
      <h4>
        退出：出售（该行业倍数 −1 格）或清算一家公司 <HelpMark topic='exit' />
      </h4>
      {holdings.length === 0 && <p className='muted'>你没有公司。</p>}
      {holdings.map(holding => (
        <CompanyRow key={holding.cardId} {...props} holding={holding} />
      ))}
    </div>
  );
}

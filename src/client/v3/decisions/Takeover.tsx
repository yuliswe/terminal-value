import { Help, HelpMark } from '#src/client/help/Help';
import type { DecisionProps } from '#src/client/v3/decisions/form';
import { plain } from '#src/client/v3/labels';
import { dilutionCost } from '#src/client/v3/table';
import { companyOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { findHolding, terminalValue } from '#src/v3/rules';
import type { Holding } from '#src/v3/types';

type AnswerProps = DecisionProps<'takeover'> & { holding: Holding };

function Accept({ game, me, decision, ask, holding }: AnswerProps) {
  const { attacker, cardId, offer } = decision;
  const { name } = companyOf(cardId);
  const rival = game.players[attacker].name;
  const repaid = P.DEBT * holding.debt;
  const after = game.players[me].cash + offer - repaid;
  return (
    <div className='form-row'>
      <span className='row-name'>
        <strong>接受</strong>：公司归{rival}
        <span className='row-note'>
          收 {offer}
          {repaid > 0 && `，先还债 ${repaid}`}，之后现金 {plain(after)}
        </span>
      </span>
      <button
        onClick={() =>
          ask(
            { kind: 'takeover', accept: true },
            `接受报价，「${name}」归${rival}`,
            `你得 ${plain(offer - repaid)}`
          )
        }
      >
        接受
      </button>
    </div>
  );
}

function Refuse({ game, me, decision, ask, holding }: AnswerProps) {
  const { cardId, pillMarkers } = decision;
  const { name } = companyOf(cardId);
  const player = game.players[me];
  const worth = terminalValue(game, player, holding).value;
  const loss = dilutionCost(game, player, holding, { pillMarkers });
  return (
    <div className='form-row'>
      <span className='row-name'>
        <strong>启动毒丸</strong>：公司留下，双方都不付现金
        <span className='row-note'>
          要放 {pillMarkers} 个<Help topic='pill'>毒丸标记</Help>
          ，按现在的样子终局少 {loss} 分：{worth} → {worth - loss}
          。标记还在的时候，谁都不能再恶意收购它，你也不能出售它，只能清算
        </span>
      </span>
      <button
        onClick={() =>
          ask(
            { kind: 'takeover', accept: false },
            `启动毒丸，放 ${pillMarkers} 个毒丸标记，留下「${name}」`,
            `终局按现在的样子少 ${loss} 分`
          )
        }
      >
        启动毒丸
      </button>
    </div>
  );
}

/** A hostile bid for one of the viewer's companies: sell, or swallow a poison pill. */
export function Takeover(props: DecisionProps<'takeover'>) {
  const { game, me, decision } = props;
  const { attacker, cardId, offer } = decision;
  const player = game.players[me];
  const holding = findHolding(player, cardId);
  if (!holding) return null;
  return (
    <div className='form'>
      <h4>
        {game.players[attacker].name} 出价 {offer} 恶意收购你的「
        {companyOf(cardId).name}」 <HelpMark topic='hostile' />
      </h4>
      <p className='muted'>
        它按现在的样子终局值 {terminalValue(game, player, holding).value} 分。
      </p>
      <Accept {...props} holding={holding} />
      <Refuse {...props} holding={holding} />
    </div>
  );
}

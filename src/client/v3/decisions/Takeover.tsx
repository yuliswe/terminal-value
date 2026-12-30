import { Help, HelpMark } from '#src/client/help/Help';
import type { DecisionProps } from '#src/client/v3/decisions/form';
import { companyOf } from '#src/v3/cards';
import { findHolding } from '#src/v3/rules';
import type { Holding } from '#src/v3/types';

type AnswerProps = DecisionProps<'takeover'> & { holding: Holding };

function Accept({ game, decision, ask, holding }: AnswerProps) {
  const { attacker, cardId } = decision;
  const { name } = companyOf(cardId);
  const rival = game.players[attacker].name;
  return (
    <div className='form-row'>
      <span className='row-name'>
        <strong>接受</strong>：公司归{rival}
        {holding.debt > 0 && (
          <span className='row-note'>
            公司上的<Help topic='debt'>债务</Help>先从收到的钱里还
          </span>
        )}
      </span>
      <button
        onClick={() =>
          ask(
            { kind: 'takeover', accept: true },
            `接受报价，「${name}」归${rival}`,
            '公司会离开你的牌桌'
          )
        }
      >
        接受
      </button>
    </div>
  );
}

function Refuse({ decision, ask }: DecisionProps<'takeover'>) {
  const { cardId, pillMarkers } = decision;
  const { name } = companyOf(cardId);
  return (
    <div className='form-row'>
      <span className='row-name'>
        <strong>启动毒丸</strong>：公司留下，双方都不付现金
        <span className='row-note'>
          要放 {pillMarkers} 个<Help topic='pill'>毒丸标记</Help>
          。标记还在的时候，谁都不能再恶意收购它，你也不能出售它，只能清算
        </span>
      </span>
      <button
        onClick={() =>
          ask(
            { kind: 'takeover', accept: false },
            `启动毒丸，放 ${pillMarkers} 个毒丸标记，留下「${name}」`,
            '毒丸标记以后可以在「融资」里回购掉，价格见「回购」'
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
  const holding = findHolding(game.players[me], cardId);
  if (!holding) return null;
  return (
    <div className='form'>
      <h4>
        {game.players[attacker].name} 出价 {offer} 恶意收购你的「
        {companyOf(cardId).name}」 <HelpMark topic='hostile' />
      </h4>
      <Accept {...props} holding={holding} />
      <Refuse {...props} />
    </div>
  );
}

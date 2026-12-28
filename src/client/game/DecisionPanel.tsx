import { useState } from 'react';
import { SIDE_NAMES } from '#src/client/game/labels';
import { HelpMark } from '#src/client/help/Help';
import { cardName, companyOf } from '#src/game/cards';
import { HAND_LIMIT } from '#src/game/constants';
import { PHILOSOPHIES } from '#src/game/data/philosophies';
import { SKILLS } from '#src/game/data/skills';
import { liquidationValue } from '#src/game/rules';
import type { Action, Decision, GameView } from '#src/game/types';

type Props<K extends Decision['kind']> = {
  game: GameView;
  decision: Extract<Decision, { kind: K }>;
  onAction: (action: Action) => void;
};

function Retain({ decision, onAction }: Props<'retain'>) {
  const name = cardName(decision.cardId);
  const skill = SKILLS[decision.skill];
  const instead =
    decision.skill === 'buyback'
      ? '弃掉你的 1 个稀释标记'
      : '在它上面免费放 1 个增长标记';
  return (
    <div className='form'>
      <h4>
        {name} 今年会给你 {decision.amount} 现金。要不要不收，改为{instead}？{' '}
        <HelpMark
          topic='skill'
          detail={[`${skill.name}（${skill.english}）：${skill.text}`]}
        />
      </h4>
      <div className='row'>
        <button
          className='primary'
          onClick={() => onAction({ type: 'decideRetain', accept: true })}
        >
          不收现金，{instead}
        </button>
        <button
          onClick={() => onAction({ type: 'decideRetain', accept: false })}
        >
          照常收 {decision.amount}
        </button>
      </div>
    </div>
  );
}

function Default({ game, decision, onAction }: Props<'default'>) {
  const player = game.players[decision.playerIndex];
  return (
    <div className='form'>
      <h4>
        违约：你还差 {decision.shortfall} 现金，必须清算一家公司。选一家：{' '}
        <HelpMark topic='default' />
      </h4>
      <div className='row'>
        {player.holdings.map(holding => (
          <button
            key={holding.cardId}
            onClick={() =>
              onAction({ type: 'decideDefault', cardId: holding.cardId })
            }
          >
            清算 {companyOf(holding.cardId).name}，得{' '}
            {liquidationValue(holding)}
          </button>
        ))}
      </div>
    </div>
  );
}

function Philosophy({ game, decision, onAction }: Props<'philosophy'>) {
  const player = game.players[decision.playerIndex];
  const open = PHILOSOPHIES.filter(spec => !player.philosophies[spec.tile]);
  return (
    <div className='form'>
      <h4>
        翻定一块理念板块。选定后终生有效，另一面永久放弃。{' '}
        <HelpMark topic='philosophy' />
      </h4>
      <div className='tiles'>
        {open.map(spec => (
          <div className='tile' key={spec.tile}>
            <div className='tile-name'>{spec.name}</div>
            {spec.sides.map(side => (
              <button
                key={side.id}
                className='side'
                onClick={() =>
                  onAction({
                    type: 'decidePhilosophy',
                    tile: spec.tile,
                    side: side.id,
                  })
                }
              >
                <strong>{SIDE_NAMES[side.id]}</strong>
                {side.lines.map(line => (
                  <span key={line.label}>
                    <b>{line.label}：</b>
                    {line.text}
                  </span>
                ))}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Discard({ game, decision, onAction }: Props<'discard'>) {
  const [chosen, setChosen] = useState<string[]>([]);
  const player = game.players[decision.playerIndex];
  const toggle = (cardId: string) =>
    setChosen(
      chosen.includes(cardId)
        ? chosen.filter(id => id !== cardId)
        : [...chosen, cardId]
    );
  return (
    <div className='form'>
      <h4>
        手牌上限是 {HAND_LIMIT} 张，请弃掉 {decision.count} 张（已选{' '}
        {chosen.length} 张） <HelpMark topic='hand' />
      </h4>
      <div className='row'>
        {player.hand.map(cardId => (
          <button
            key={cardId}
            className={chosen.includes(cardId) ? 'chosen' : ''}
            onClick={() => toggle(cardId)}
          >
            {cardName(cardId)}
          </button>
        ))}
      </div>
      <div className='row'>
        <button
          className='primary'
          disabled={chosen.length !== decision.count}
          onClick={() => onAction({ type: 'decideDiscard', cardIds: chosen })}
        >
          弃掉这些牌
        </button>
      </div>
    </div>
  );
}

/** A choice the year-end settlement is waiting on. */
export function DecisionPanel({
  game,
  decision,
  onAction,
}: {
  game: GameView;
  decision: Decision;
  onAction: (action: Action) => void;
}) {
  switch (decision.kind) {
    case 'retain':
      return <Retain game={game} decision={decision} onAction={onAction} />;
    case 'default':
      return <Default game={game} decision={decision} onAction={onAction} />;
    case 'philosophy':
      return <Philosophy game={game} decision={decision} onAction={onAction} />;
    case 'discard':
      return <Discard game={game} decision={decision} onAction={onAction} />;
  }
}

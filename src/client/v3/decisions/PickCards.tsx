import { type ReactNode, useState } from 'react';
import { HelpMark } from '#src/client/help/Help';
import { CardView } from '#src/client/v3/cards/CardView';
import { CompanyCard } from '#src/client/v3/cards/CompanyCard';
import type { DecisionProps } from '#src/client/v3/decisions/form';
import { classes } from '#src/client/v3/labels';
import { optionsOf } from '#src/client/v3/options';
import { cardOf, companyOf, driverSpecOf } from '#src/v3/cards';
import { handLimit } from '#src/v3/settlement';
import type { GameView } from '#src/v3/view';

function cardName(cardId: string): string {
  const card = cardOf(cardId);
  return card.kind === 'company' ? card.name : driverSpecOf(card.type).name;
}

/** Cards with a switch on each, and one button that takes exactly `count` of them. */
function ChooseSome({
  game,
  cardIds,
  count,
  verb,
  onDone,
}: {
  game: GameView;
  cardIds: string[];
  count: number;
  verb: string;
  onDone: (chosen: string[]) => void;
}) {
  const [chosen, setChosen] = useState<string[]>([]);
  const toggle = (cardId: string): void =>
    setChosen(
      chosen.includes(cardId)
        ? chosen.filter(id => id !== cardId)
        : [...chosen, cardId]
    );
  return (
    <>
      <div className='row'>
        <button
          className='primary'
          disabled={chosen.length !== count}
          onClick={() => onDone(chosen)}
        >
          {verb}选中的 {count} 张
        </button>
        <span className='muted'>已选 {chosen.length} 张</span>
      </div>
      <div className='cards'>
        {cardIds.map(cardId => (
          <CardView key={cardId} game={game} cardId={cardId}>
            <button
              className={classes('card-pick', chosen.includes(cardId) && 'chosen')}
              onClick={() => toggle(cardId)}
            >
              {chosen.includes(cardId) ? `✓ ${verb}这张` : `${verb}这张`}
            </button>
          </CardView>
        ))}
      </div>
    </>
  );
}

function listed(cardIds: string[]): ReactNode {
  return cardIds.map(cardId => `「${cardName(cardId)}」`).join('');
}

export function Keep({ game, decision, ask }: DecisionProps<'keep'>) {
  return (
    <div className='form'>
      <h4>
        你抽到了 {decision.options.length} 张驱动牌，留 {decision.keep}{' '}
        张，其余弃掉 <HelpMark topic='research' />
      </h4>
      <ChooseSome
        game={game}
        cardIds={decision.options}
        count={decision.keep}
        verb='留下'
        onDone={cardIds =>
          ask({ kind: 'keep', cardIds }, `留下${listed(cardIds)}`, '其余的会弃掉')
        }
      />
    </div>
  );
}

export function Discard({ game, me, decision, ask }: DecisionProps<'discard'>) {
  const player = game.players[me];
  return (
    <div className='form'>
      <h4>
        手牌上限是 {handLimit(player)} 张，要弃掉 {decision.count} 张{' '}
        <HelpMark topic='hand' />
      </h4>
      <ChooseSome
        game={game}
        cardIds={player.hand}
        count={decision.count}
        verb='弃掉'
        onDone={cardIds =>
          ask(
            { kind: 'discard', cardIds },
            `弃掉${listed(cardIds)}`,
            '弃掉的牌拿不回来'
          )
        }
      />
    </div>
  );
}

export function PickMarket({ game, send, ask }: DecisionProps<'pickMarket'>) {
  return (
    <div className='form'>
      <h4>
        捡漏：从公开市场拿 1 张公司牌，别人不能竞购{' '}
        <HelpMark topic='acquireEffect' />
      </h4>
      <div className='cards'>
        {optionsOf(game, 'pickMarket').map(option => {
          const cardId =
            option.marketIndex === null ? null : game.market[option.marketIndex];
          if (!cardId) return null;
          const what = `拿走「${companyOf(cardId).name}」`;
          return (
            <CompanyCard key={cardId} game={game} cardId={cardId} still>
              <button
                className='card-pick'
                onClick={() => ask(option, what, '空位会翻开一张新牌')}
              >
                拿这张
              </button>
            </CompanyCard>
          );
        })}
      </div>
      <div className='row form-end'>
        <button
          onClick={() => send({ kind: 'pickMarket', marketIndex: null }, '不拿')}
        >
          不拿
        </button>
      </div>
    </div>
  );
}

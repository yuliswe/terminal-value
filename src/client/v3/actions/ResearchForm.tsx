import { HelpMark } from '#src/client/help/Help';
import type { FormProps } from '#src/client/v3/actions/form';
import { optionsOf } from '#src/client/v3/options';
import { supplyLinks } from '#src/client/v3/table';
import { companyOf } from '#src/v3/cards';
import { INDUSTRY_NAME, STAGE_NAME } from '#src/v3/data/names';
import { purchasePrice, skillHolder } from '#src/v3/rules';

function MarketRow({
  game,
  me,
  send,
  marketIndex,
}: FormProps & { marketIndex: number }) {
  const cardId = game.market[marketIndex];
  if (!cardId) return null;
  const card = companyOf(cardId);
  const links = supplyLinks(game.players[me], cardId);
  return (
    <div className='form-row'>
      <span className='row-name'>
        <strong>{card.name}</strong>{' '}
        <span className='muted'>
          {INDUSTRY_NAME[card.industry]} · {STAGE_NAME[card.stage]}期 ·
          收购时付 {purchasePrice(game, game.players[me], card)}
        </span>
        {links.length > 0 && (
          <span className='row-note link-note'>★ {links.join('；')}</span>
        )}
      </span>
      <button
        onClick={() =>
          send(
            { kind: 'researchMarket', marketIndex },
            `拿公开市场的「${card.name}」。其他玩家可以依次出价竞购，之后你抽 1 张驱动牌`
          )
        }
      >
        拿这张，再抽 1 张驱动牌
      </button>
    </div>
  );
}

export function ResearchForm(props: FormProps) {
  const { game, me, send } = props;
  const extra = skillHolder(game.players[me], 'research') ? 1 : 0;
  const draw = `抽 ${3 + extra} 张驱动牌，留 ${2 + extra} 张`;
  return (
    <div className='form'>
      <h4>
        调研：二选一 <HelpMark topic='research' />
      </h4>
      {optionsOf(game, 'researchMarket').map(({ marketIndex }) => (
        <MarketRow key={marketIndex} {...props} marketIndex={marketIndex} />
      ))}
      {optionsOf(game, 'researchDeck').map(option => (
        <div className='row form-end' key='deck'>
          <button onClick={() => send(option, draw)}>{draw}</button>
        </div>
      ))}
    </div>
  );
}

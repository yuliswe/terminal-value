import { Help, HelpMark } from '#src/client/help/Help';
import type { FormProps } from '#src/client/v3/actions/form';
import { HostileOffers } from '#src/client/v3/actions/HostileOffers';
import { plain } from '#src/client/v3/labels';
import { optionsOf } from '#src/client/v3/options';
import { asIfBought } from '#src/client/v3/table';
import { companyOf, isCompany } from '#src/v3/cards';
import {
  cashFlowOf,
  holdingLimit,
  purchasePrice,
  terminalValue,
} from '#src/v3/rules';
import type { CompanyCard, Seat } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

/** What the company would score as it is, once it lies next to the others. */
function worthNote(game: GameView, seat: Seat, card: CompanyCard): string {
  const price = purchasePrice(game, seat, card);
  const bought = asIfBought(seat, card.id, price);
  const flow = cashFlowOf(bought.seat, bought.holding);
  const { value } = terminalValue(game, bought.seat, bought.holding);
  return `买下后现金流 ${plain(flow)}，按现在的样子终局值 ${value} 分`;
}

function HandRow({ game, me, send, card }: FormProps & { card: CompanyCard }) {
  const player = game.players[me];
  const offers = optionsOf(game, 'acquire').filter(
    option => option.cardId === card.id
  );
  const price = purchasePrice(game, player, card);
  return (
    <div className='form-row'>
      <span className='row-name'>
        <strong>{card.name}</strong>
        <span className='row-note'>{worthNote(game, player, card)}</span>
      </span>
      {offers.map(option => {
        const cost = purchasePrice(game, player, card, option.illiquidity);
        const how = option.illiquidity ? '打「流动性折价」，' : '';
        return (
          <button
            key={how}
            onClick={() => send(option, `${how}付 ${cost} 收购「${card.name}」`)}
          >
            {how}付 {cost} 收购
          </button>
        );
      })}
      {offers.length === 0 && (
        <Help
          topic='acquire'
          className='muted'
          detail={[
            `它现在的价格是 ${price}，你有 ${player.cash} 现金。`,
            `你有 ${player.holdings.length} 家公司，持仓上限 ${holdingLimit(player)} 家。`,
            '翻定的理念也可能禁止你收购它。',
          ]}
        >
          要付 {price}，现在不能收购
        </Help>
      )}
    </div>
  );
}

/** Buying from hand: the acquire action, or the one purchase an exit allows. */
export function HandPurchases(props: FormProps) {
  const { game, me } = props;
  const cards = game.players[me].hand.filter(isCompany).map(companyOf);
  return (
    <>
      {cards.length === 0 && (
        <p className='muted'>手里没有公司牌。公司牌靠调研从公开市场拿。</p>
      )}
      {cards.map(card => (
        <HandRow key={card.id} {...props} card={card} />
      ))}
    </>
  );
}

export function AcquireForm(props: FormProps) {
  return (
    <div className='form'>
      <h4>
        收购：打出手牌里的一家公司，付价格，该行业倍数 +1 格{' '}
        <HelpMark topic='acquire' />
      </h4>
      <HandPurchases {...props} />
      <HostileOffers {...props} />
    </div>
  );
}

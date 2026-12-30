import { useState } from 'react';
import { HelpMark } from '#src/client/help/Help';
import { CompanyCard } from '#src/client/v3/cards/CompanyCard';
import { AmountStepper } from '#src/client/v3/decisions/AmountStepper';
import type { DecisionProps } from '#src/client/v3/decisions/form';
import { optionsOf } from '#src/client/v3/options';
import { companyOf } from '#src/v3/cards';
import { findHolding } from '#src/v3/rules';
import type { Stake } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

function offerText(game: GameView, { playerIndex, amount }: Stake): string {
  return `${game.players[playerIndex].name} 出价 ${amount}`;
}

function OfferList({ game, offers }: { game: GameView; offers: Stake[] }) {
  if (offers.length === 0) return null;
  return (
    <ul className='money-list'>
      {offers.map(offer => (
        <li key={offer.playerIndex}>{offerText(game, offer)}</li>
      ))}
    </ul>
  );
}

/** The company on sale. It still lies on its owner's table, so this is a copy. */
function CompanyOnSale({
  game,
  seller,
  cardId,
}: {
  game: GameView;
  seller: number;
  cardId: string;
}) {
  return (
    <div className='cards'>
      <CompanyCard
        game={game}
        cardId={cardId}
        holding={findHolding(game.players[seller], cardId)}
        playerIndex={seller}
        still
      />
    </div>
  );
}

function OfferForm({ decision, send }: Pick<DecisionProps<'offer'>, 'decision' | 'send'>) {
  const least = decision.ask + 1;
  const [amount, setAmount] = useState(least);
  return (
    <div className='row'>
      <AmountStepper
        label='你出多少'
        amount={amount}
        least={least}
        most={decision.most}
        onChange={setAmount}
      />
      <button
        className='primary'
        onClick={() => send({ kind: 'offer', amount }, `出价 ${amount}`)}
      >
        出价 {amount}
      </button>
      <button onClick={() => send({ kind: 'offer', amount: null }, '不出价')}>
        不出价
      </button>
    </div>
  );
}

/** Another player is selling a company: offer more than the bank would pay, or stay out. */
export function Offer({ game, me, decision, send }: DecisionProps<'offer'>) {
  const { seller, cardId, ask, most, offers } = decision;
  return (
    <div className='form'>
      <h4>
        {game.players[seller].name} 要出售「{companyOf(cardId).name}」，公布价 {ask}
        。要不要加价买下？ <HelpMark topic='saleAsk' />
      </h4>
      <p>
        出价要高于 {ask}，最多 {most}。你有 {game.players[me].cash}{' '}
        现金。买下要用掉你今年的「收购」。
      </p>
      <OfferList game={game} offers={offers} />
      <OfferForm decision={decision} send={send} />
      <CompanyOnSale game={game} seller={seller} cardId={cardId} />
    </div>
  );
}

/** The seller lets one of the offers through, or sells to the bank after all. */
export function PickOffer({ game, me, decision, ask: confirm }: DecisionProps<'pickOffer'>) {
  const { cardId, ask, offers } = decision;
  const allowed = optionsOf(game, 'pickOffer');
  const choices = allowed.map(option => {
    const offer = offers.find(({ playerIndex }) => playerIndex === option.buyer);
    const text = offer
      ? `卖给${game.players[offer.playerIndex].name}（${offer.amount}）`
      : `按公布价 ${ask} 卖给银行`;
    return { option, text, last: !offer };
  });
  // The offers first, the bank after them.
  choices.sort((a, b) => Number(a.last) - Number(b.last));
  return (
    <div className='form'>
      <h4>
        谁买走「{companyOf(cardId).name}」？ <HelpMark topic='saleAsk' />
      </h4>
      <OfferList game={game} offers={offers} />
      <div className='row'>
        {choices.map(({ option, text }) => (
          <button
            key={text}
            onClick={() => confirm(option, text, '公司会离开你的牌桌')}
          >
            {text}
          </button>
        ))}
      </div>
      <CompanyOnSale game={game} seller={me} cardId={cardId} />
    </div>
  );
}

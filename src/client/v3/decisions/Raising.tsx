import { useState } from 'react';
import { HelpMark } from '#src/client/help/Help';
import { CardCopy } from '#src/client/v3/cards/CardCopy';
import { AmountStepper } from '#src/client/v3/decisions/AmountStepper';
import type { DecisionProps } from '#src/client/v3/decisions/form';
import { optionsOf } from '#src/client/v3/options';
import { companyOf } from '#src/v3/cards';
import { directPrice, lowestRaise } from '#src/v3/direct';
import type { DirectPurchase } from '#src/v3/state';
import type { GameView } from '#src/v3/view';

/** The card being bought. It still lies in the market, so this is a copy. */
function CardAtStake({ game, purchase }: { game: GameView; purchase: DirectPurchase }) {
  const { cardId, section } = purchase;
  return (
    <CardCopy game={game} cardId={cardId} atPremium={section === 'companies'} />
  );
}

/** What the card would cost the viewer without any raise. */
function ownPrice({ game, me, decision }: Pick<DecisionProps<'raise'>, 'game' | 'me' | 'decision'>) {
  const { section, cardId } = decision.purchase;
  return directPrice(game, game.players[me], section, cardId);
}

function RaiseForm(props: DecisionProps<'raise'>) {
  const { game, me, decision, send } = props;
  const least = lowestRaise(decision.high);
  const [amount, setAmount] = useState(least);
  return (
    <div className='row'>
      <AmountStepper
        label='你加多少'
        amount={amount}
        least={least}
        most={game.players[me].cash - ownPrice(props)}
        onChange={setAmount}
      />
      <button
        className='primary'
        onClick={() => send({ kind: 'raise', amount }, `加价 ${amount}`)}
      >
        加价 {amount}
      </button>
      <button onClick={() => send({ kind: 'raise', amount: null }, '不加价')}>
        不加价
      </button>
    </div>
  );
}

/** Another player is buying a card on the spot: pay extra to have it instead, or stay out. */
export function Raise(props: DecisionProps<'raise'>) {
  const { game, me, decision } = props;
  const { purchase, high } = decision;
  const buyer = game.players[purchase.buyer].name;
  const { name } = companyOf(purchase.cardId);
  const what = purchase.section === 'flagships' ? '收购龙头' : '溢价收购';
  const price = ownPrice(props);
  const { cash } = game.players[me];
  return (
    <div className='form'>
      <h4>
        {`${buyer} 要${what}「${name}」，要不要加价抢？`} <HelpMark topic='directBuy' />
      </h4>
      <p>
        {high
          ? `${game.players[high.playerIndex].name} 加价 ${high.amount}。你买它要付 ${price}，另加你的加价，至少 ${lowestRaise(high)}。你有 ${cash} 现金。每人只有一次机会。`
          : `还没有人加价。你买它要付 ${price}，另加你的加价。你有 ${cash} 现金。每人只有一次机会。`}
      </p>
      <RaiseForm {...props} />
      <CardAtStake game={game} purchase={purchase} />
    </div>
  );
}

/** Somebody raised on the viewer's purchase: pay as much extra, or let them have the card. */
export function AnswerRaise({ game, decision, send }: DecisionProps<'answerRaise'>) {
  const { purchase, raiser, amount } = decision;
  const rival = game.players[raiser].name;
  const { name } = companyOf(purchase.cardId);
  const match = optionsOf(game, 'answerRaise').find(option => option.match);
  const pay = `跟价，多付 ${amount}`;
  const letGo = `放手，收下 ${amount}`;
  return (
    <div className='form'>
      <h4>
        {`${rival} 加价 ${amount} 抢「${name}」`} <HelpMark topic='directBuy' />
      </h4>
      <p>
        {`跟价，你付 ${purchase.price + purchase.fee} 再多付 ${amount} 给银行，牌归你。放手，你收下 ${amount} 现金，牌归${rival}，${purchase.afterExit ? '这次立即收购就没有了' : '你的这次收购不算做过'}。`}
      </p>
      <div className='row'>
        <button disabled={!match} onClick={() => match && send(match, pay)}>
          {pay}
        </button>
        <button onClick={() => send({ kind: 'answerRaise', match: false }, letGo)}>
          {letGo}
        </button>
      </div>
      <CardAtStake game={game} purchase={purchase} />
    </div>
  );
}

import { useState } from 'react';
import { HelpMark } from '#src/client/help/Help';
import { CardCopy } from '#src/client/v3/cards/CardCopy';
import { AmountStepper } from '#src/client/v3/decisions/AmountStepper';
import type { DecisionProps } from '#src/client/v3/decisions/form';
import { optionsOf } from '#src/client/v3/options';
import { cardNameOf } from '#src/v3/cards';
import { sectionOf } from '#src/v3/effects';
import type { MarketSection } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

/** Where in the public market the card lies. */
type Spot = { section: MarketSection; marketIndex: number };

function cardAt(game: GameView, { section, marketIndex }: Spot): string | null {
  return sectionOf(game, section)[marketIndex];
}

/** The market card the bidding is about. It still lies in the market, so this is a copy. */
function CardAtStake({ game, at }: { game: GameView; at: Spot }) {
  const cardId = cardAt(game, at);
  if (!cardId) return null;
  return <CardCopy game={game} cardId={cardId} />;
}

function nameAt(game: GameView, at: Spot): string {
  const cardId = cardAt(game, at);
  return cardId ? cardNameOf(cardId) : '';
}

function AmountForm({ game, me, send }: Omit<DecisionProps<'bid'>, 'ask'>) {
  const lowest = Math.min(
    ...optionsOf(game, 'bid').flatMap(({ amount }) => amount ?? [])
  );
  const { cash } = game.players[me];
  const [amount, setAmount] = useState(lowest);
  if (!Number.isFinite(lowest))
    return <span className='muted'>你的现金不够出价。</span>;
  return (
    <>
      <AmountStepper
        label='你出多少'
        amount={amount}
        least={lowest}
        most={cash}
        onChange={setAmount}
      />
      <button
        className='primary'
        onClick={() => send({ kind: 'bid', amount }, `出价 ${amount}`)}
      >
        出价 {amount}
      </button>
    </>
  );
}

export function Bid(props: DecisionProps<'bid'>) {
  const { game, me, decision, send } = props;
  const { high, initiator } = decision;
  return (
    <div className='form'>
      <h4>
        {game.players[initiator].name} 在调研「{nameAt(game, decision)}
        」，要不要出价抢？ <HelpMark topic='bid' />
      </h4>
      <p>
        {high
          ? `现在最高出价：${game.players[high.playerIndex].name} ${high.amount}。`
          : '还没有人出价。'}
        你有 {game.players[me].cash} 现金。每人只有一次出价机会。
      </p>
      <div className='row'>
        <AmountForm {...props} />
        <button onClick={() => send({ kind: 'bid', amount: null }, '不出价')}>
          不出价
        </button>
      </div>
      <CardAtStake game={game} at={decision} />
    </div>
  );
}

export function AnswerBid({ game, me, decision, ask }: DecisionProps<'answerBid'>) {
  const { amount, bidder } = decision;
  const card = nameAt(game, decision);
  const rival = game.players[bidder].name;
  const match = optionsOf(game, 'answerBid').find(option => option.match);
  return (
    <div className='form'>
      <h4>
        {rival} 出价 {amount} 抢「{card}」 <HelpMark topic='bid' />
      </h4>
      <div className='row'>
        <button
          disabled={!match}
          onClick={() =>
            match &&
            ask(match, `跟价：付 ${amount} 给银行，留下「${card}」`, '之后会抽 1 张驱动牌')
          }
        >
          跟价：付 {amount} 给银行，牌归你
        </button>
        <button
          onClick={() =>
            ask(
              { kind: 'answerBid', match: false },
              `放手：收 ${amount} 现金，「${card}」归${rival}`,
              '之后会抽 1 张驱动牌'
            )
          }
        >
          放手：收 {amount} 现金，牌归{rival}
        </button>
      </div>
      <p className='muted'>
        你有 {game.players[me].cash} 现金。无论选哪个，你都照常抽 1 张驱动牌。
      </p>
      <CardAtStake game={game} at={decision} />
    </div>
  );
}

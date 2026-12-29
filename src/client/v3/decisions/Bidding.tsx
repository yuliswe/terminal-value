import { useState } from 'react';
import { HelpMark } from '#src/client/help/Help';
import { CompanyCard } from '#src/client/v3/cards/CompanyCard';
import type { DecisionProps } from '#src/client/v3/decisions/form';
import { optionsOf } from '#src/client/v3/options';
import { companyOf } from '#src/v3/cards';
import type { GameView } from '#src/v3/view';

/** The market card the bidding is about. It still lies in the market, so this is a copy. */
function CardAtStake({
  game,
  marketIndex,
}: {
  game: GameView;
  marketIndex: number;
}) {
  const cardId = game.market[marketIndex];
  if (!cardId) return null;
  return (
    <div className='cards'>
      <CompanyCard game={game} cardId={cardId} still />
    </div>
  );
}

function nameAt(game: GameView, marketIndex: number): string {
  const cardId = game.market[marketIndex];
  return cardId ? companyOf(cardId).name : '';
}

function AmountForm({ game, me, send }: Omit<DecisionProps<'bid'>, 'ask'>) {
  const lowest = Math.min(
    ...optionsOf(game, 'bid').flatMap(({ amount }) => amount ?? [])
  );
  const { cash } = game.players[me];
  const [amount, setAmount] = useState(lowest);
  const valid = Number.isInteger(amount) && amount >= lowest && amount <= cash;
  if (!Number.isFinite(lowest))
    return <span className='muted'>你的现金不够出价。</span>;
  return (
    <>
      <label className='check'>
        出价（{lowest} 到 {cash}）
        <input
          type='number'
          className='amount'
          value={amount}
          min={lowest}
          max={cash}
          onChange={event => setAmount(Number(event.target.value))}
        />
      </label>
      <button
        className='primary'
        disabled={!valid}
        onClick={() => send({ kind: 'bid', amount }, `出价 ${amount}`)}
      >
        出价 {amount}
      </button>
    </>
  );
}

export function Bid(props: DecisionProps<'bid'>) {
  const { game, me, decision, send } = props;
  const { high, initiator, marketIndex } = decision;
  return (
    <div className='form'>
      <h4>
        {game.players[initiator].name} 在调研「{nameAt(game, marketIndex)}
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
      <CardAtStake game={game} marketIndex={marketIndex} />
    </div>
  );
}

export function AnswerBid({ game, me, decision, ask }: DecisionProps<'answerBid'>) {
  const { amount, bidder, marketIndex } = decision;
  const card = nameAt(game, marketIndex);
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
      <CardAtStake game={game} marketIndex={marketIndex} />
    </div>
  );
}

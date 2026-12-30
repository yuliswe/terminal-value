import { Help } from '#src/client/help/Help';
import { RaidSwap } from '#src/client/v3/actions/RaidSwap';
import { CardRow, Section } from '#src/client/v3/board/Section';
import { CardView } from '#src/client/v3/cards/CardView';
import { DriverCard } from '#src/client/v3/cards/DriverCard';
import type { OnAction } from '#src/client/v3/options';
import { cardOf } from '#src/v3/cards';
import { handLimit } from '#src/v3/settlement';
import type { GameView } from '#src/v3/view';

/** A card in hand. Only 恶意收购 has something to do on the card itself. */
function HandCard({
  game,
  cardId,
  onAction,
}: {
  game: GameView;
  cardId: string;
  onAction: OnAction;
}) {
  const card = cardOf(cardId);
  if (card.kind === 'driver' && card.type === 'raid')
    return (
      <DriverCard
        game={game}
        card={card}
        action={<RaidSwap game={game} onAction={onAction} />}
      />
    );
  return <CardView game={game} cardId={cardId} inHand />;
}

/** The viewer's own hand; nobody else's is ever shown. */
export function Hand({
  game,
  me,
  onAction,
}: {
  game: GameView;
  me: number;
  onAction: OnAction;
}) {
  const player = game.players[me];
  const { hand } = player;
  const limit = handLimit(player);
  return (
    <Section
      name='hand'
      title='你的手牌'
      topic='hand'
      note={
        <Help
          topic='hand'
          className='plain'
          detail={[`你有 ${hand.length} 张手牌，年末上限 ${limit} 张。`]}
        >
          {hand.length} / {limit} 张
        </Help>
      }
    >
      <CardRow>
        {hand.length === 0 && <p className='row-empty'>没有手牌</p>}
        {hand.map(cardId => (
          <HandCard
            key={cardId}
            game={game}
            cardId={cardId}
            onAction={onAction}
          />
        ))}
      </CardRow>
    </Section>
  );
}

import { CompanyCard } from '#src/client/v3/cards/CompanyCard';
import { DriverCard } from '#src/client/v3/cards/DriverCard';
import { cardOf } from '#src/v3/cards';
import type { GameView } from '#src/v3/view';

/** A second picture of a market card, shown in the panel of a decision that is about it. */
export function CardCopy({
  game,
  cardId,
  atPremium,
}: {
  game: GameView;
  cardId: string;
  /** Prices a company as bought straight from the company section. */
  atPremium?: boolean;
}) {
  const card = cardOf(cardId);
  return (
    <div className='cards'>
      {card.kind === 'company' ? (
        <CompanyCard game={game} cardId={cardId} atPremium={atPremium} still />
      ) : (
        <DriverCard game={game} card={card} still />
      )}
    </div>
  );
}

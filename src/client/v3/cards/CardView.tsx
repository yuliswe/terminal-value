import type { ReactNode } from 'react';
import { CompanyCard } from '#src/client/v3/cards/CompanyCard';
import { DriverCard } from '#src/client/v3/cards/DriverCard';
import { cardOf } from '#src/v3/cards';
import type { GameView } from '#src/v3/view';

/** Any card that is not on a player's table: a company or a driver card. */
export function CardView({
  game,
  cardId,
  children,
}: {
  game: GameView;
  cardId: string;
  children?: ReactNode;
}) {
  const card = cardOf(cardId);
  return card.kind === 'company' ? (
    <CompanyCard game={game} cardId={cardId}>
      {children}
    </CompanyCard>
  ) : (
    <DriverCard game={game} card={card}>
      {children}
    </DriverCard>
  );
}

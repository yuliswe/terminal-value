import { COMPANIES } from '#src/game/data/companies';
import { DRIVERS } from '#src/game/data/drivers';
import type {
  Card,
  CompanyCard,
  DriverCard,
  DriverSpec,
  DriverType,
} from '#src/game/types';

const DRIVER_CARDS: DriverCard[] = Object.values(DRIVERS).flatMap(spec =>
  Array.from({ length: spec.copies }, (_, copy) => ({
    kind: 'driver' as const,
    id: `d-${spec.type}-${copy + 1}`,
    type: spec.type,
  }))
);

const CARD_BY_ID = new Map<string, Card>(
  [...COMPANIES, ...DRIVER_CARDS].map(card => [card.id, card])
);

export const ALL_CARD_IDS: string[] = [...CARD_BY_ID.keys()];

export function cardOf(cardId: string): Card {
  const card = CARD_BY_ID.get(cardId);
  if (!card) throw new Error(`Unknown card ${cardId}`);
  return card;
}

export function companyOf(cardId: string): CompanyCard {
  const card = cardOf(cardId);
  if (card.kind !== 'company') throw new Error(`${cardId} is not a company`);
  return card;
}

export function isCompany(cardId: string): boolean {
  return cardOf(cardId).kind === 'company';
}

export function driverTypeOf(cardId: string): DriverType | null {
  const card = cardOf(cardId);
  return card.kind === 'driver' ? card.type : null;
}

export function driverSpecOf(cardId: string): DriverSpec {
  const type = driverTypeOf(cardId);
  if (!type) throw new Error(`${cardId} is not a driver card`);
  return DRIVERS[type];
}

export function cardName(cardId: string): string {
  const card = cardOf(cardId);
  return card.kind === 'company' ? card.name : DRIVERS[card.type].name;
}

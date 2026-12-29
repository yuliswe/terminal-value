import { COMPANIES } from '#src/v3/data/companies';
import { DRIVERS } from '#src/v3/data/drivers';
import { MACROS } from '#src/v3/data/macros';
import type {
  Card,
  CompanyCard,
  DriverCard,
  DriverSpec,
  DriverType,
  MacroId,
  MacroSpec,
} from '#src/v3/types';

const companies = new Map(COMPANIES.map(card => [card.id, card]));

export const DRIVER_CARDS: DriverCard[] = DRIVERS.flatMap(spec =>
  Array.from({ length: spec.copies }, (_, copy) => ({
    kind: 'driver' as const,
    id: `d-${spec.type}-${copy + 1}`,
    type: spec.type,
  }))
);

const drivers = new Map(DRIVER_CARDS.map(card => [card.id, card]));
const driverSpecs = new Map(DRIVERS.map(spec => [spec.type, spec]));
const macros = new Map(MACROS.map(spec => [spec.id, spec]));

export function companyOf(cardId: string): CompanyCard {
  const card = companies.get(cardId);
  if (!card) throw new Error(`No company card ${cardId}`);
  return card;
}

export function cardOf(cardId: string): Card {
  const card = companies.get(cardId) ?? drivers.get(cardId);
  if (!card) throw new Error(`No card ${cardId}`);
  return card;
}

export function isCompany(cardId: string): boolean {
  return companies.has(cardId);
}

/** The first card of the wanted driver kind among these, if any. */
export function driverIn(
  cardIds: string[],
  type: DriverType
): string | undefined {
  return cardIds.find(id => drivers.get(id)?.type === type);
}

export function driverSpecOf(type: DriverType): DriverSpec {
  const spec = driverSpecs.get(type);
  if (!spec) throw new Error(`No driver kind ${type}`);
  return spec;
}

export function macroOf(id: MacroId): MacroSpec {
  const spec = macros.get(id);
  if (!spec) throw new Error(`No macro card ${id}`);
  return spec;
}

export function companyNamed(name: string): CompanyCard {
  const card = COMPANIES.find(company => company.name === name);
  if (!card) throw new Error(`No company called ${name}`);
  return card;
}

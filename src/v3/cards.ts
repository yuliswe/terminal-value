import { COMPANIES } from '#src/v3/data/companies';
import { DRIVERS } from '#src/v3/data/drivers';
import { INDUSTRY_NAME } from '#src/v3/data/names';
import { MACROS } from '#src/v3/data/macros';
import type {
  Card,
  CompanyCard,
  DriverCard,
  DriverSpec,
  DriverType,
  Industry,
  MacroId,
  MacroSpec,
  ReportDirection,
} from '#src/v3/types';

const companies = new Map(COMPANIES.map(card => [card.id, card]));

export function isReportType(type: DriverType): type is ReportDirection {
  return type === 'short' || type === 'long';
}

/** One report of this kind for each industry. */
function reportCopies(type: ReportDirection): DriverCard[] {
  return (Object.keys(INDUSTRY_NAME) as Industry[]).map(industry => ({
    kind: 'driver',
    id: `d-${type}-${industry}`,
    type,
    industry,
  }));
}

function driverCopies({ type, copies }: DriverSpec): DriverCard[] {
  if (isReportType(type)) return reportCopies(type);
  return Array.from({ length: copies }, (_, copy) => ({
    kind: 'driver',
    id: `d-${type}-${copy + 1}`,
    type,
  }));
}

/** Every driver card there is, the reports that stay in the box included. */
export const DRIVER_CARDS: DriverCard[] = DRIVERS.flatMap(driverCopies);
/** The research reports, of which a few are in play in any one game. */
export const REPORT_CARDS = DRIVER_CARDS.filter(card => isReportType(card.type));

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

/** What a card is called: a report's name includes its industry. */
export function cardNameOf(cardId: string): string {
  const card = cardOf(cardId);
  if (card.kind === 'company') return card.name;
  const { name } = driverSpecOf(card.type);
  return card.industry ? `${INDUSTRY_NAME[card.industry]} ${name}` : name;
}

/** The card that would make this claim true. */
export function reportCardId(
  industry: Industry,
  direction: ReportDirection
): string {
  return `d-${direction}-${industry}`;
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

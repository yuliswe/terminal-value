import { companyOf, macroOf } from '#src/v3/cards';
import { MILESTONES } from '#src/v3/data/milestones';
import { P } from '#src/v3/data/params';
import type {
  CompanyCard,
  Element,
  Holding,
  Industry,
  MilestoneId,
  RewardId,
  ScoreLine,
  Seat,
  SideId,
  SkillId,
  Stage,
  Table,
} from '#src/v3/types';

export const INDUSTRIES: Industry[] = ['T', 'H', 'C', 'I', 'F', 'R'];

const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, value));

export function hasSide(seat: Seat, side: SideId): boolean {
  return seat.sides.includes(side);
}

/** Whether one of the milestones the seat has met unlocks this reward. */
export function hasReward(seat: Seat, reward: RewardId): boolean {
  return MILESTONES.some(
    spec => spec.reward === reward && seat.milestones.includes(spec.id)
  );
}

export function findHolding(seat: Seat, cardId: string): Holding | undefined {
  return seat.holdings.find(holding => holding.cardId === cardId);
}

/** How many times a startup or growth card has upgraded. */
export function upgradesOf(holding: Holding): number {
  const card = companyOf(holding.cardId);
  if (card.stage === 'S') {
    const first = holding.growth >= card.steps1 ? 1 : 0;
    const second = holding.growth >= card.steps1 + card.steps2 ? 1 : 0;
    return first + second;
  }
  if (card.stage === 'G') return holding.growth >= card.steps1 ? 1 : 0;
  return 0;
}

/** The stage the company is in now; cards upgrade as they grow. */
export function stageOf(holding: Holding): Stage {
  const card = companyOf(holding.cardId);
  const upgrades = upgradesOf(holding);
  if (card.stage === 'S') return (['S', 'G', 'M'] as const)[upgrades];
  if (card.stage === 'G') return (['G', 'M'] as const)[upgrades];
  return card.stage;
}

export type Supply = {
  /** Needs another of your own companies supplies. */
  own: number;
  /** Needs bought from another player's supplier. */
  outsourced: number;
  complete: boolean;
};

export function supplyOf(seat: Seat, holding: Holding): Supply {
  const card = companyOf(holding.cardId);
  const others = seat.holdings.filter(other => other.cardId !== card.id);
  let own = 0;
  let outsourced = 0;
  for (const need of card.needs) {
    if (others.some(other => companyOf(other.cardId).provides.includes(need)))
      own += 1;
    else if (holding.orders[need]) outsourced += 1;
  }
  // 转型: one need counts as supplied by yourself as long as you own another company.
  if (
    card.skill === 'pivot' &&
    own + outsourced < card.needs.length &&
    others.length > 0
  )
    own += 1;
  return { own, outsourced, complete: own + outsourced >= card.needs.length };
}

/**
 * The two skills that are about supply itself and work with needs still missing, and the
 * link of a flagship, which is no skill and always works.
 */
export function supplyIndependent(skill: CompanyCard['skill']): boolean {
  return skill === 'pivot' || skill === 'earlyrev' || skill === 'link';
}

/** Skills only work while every need is supplied; two skills are about supply itself and always work. */
export function skillActive(seat: Seat, holding: Holding): boolean {
  if (supplyIndependent(companyOf(holding.cardId).skill)) return true;
  return supplyOf(seat, holding).complete;
}

/** The holding whose skill this is, if the seat owns it and it is working. */
export function skillHolder(seat: Seat, skill: SkillId): Holding | undefined {
  return seat.holdings.find(
    holding =>
      companyOf(holding.cardId).skill === skill && skillActive(seat, holding)
  );
}

/** Whether this holding carries the skill and the skill is working. */
export function hasSkill(seat: Seat, holding: Holding, skill: SkillId): boolean {
  return companyOf(holding.cardId).skill === skill && skillActive(seat, holding);
}

const has = hasSkill;

/**
 * Which of your other companies supplies this need. When two provide the same element,
 * the one bought first counts; holdings are kept in the order they were bought.
 */
export function supplierOf(
  seat: Seat,
  holding: Holding,
  need: Element
): Holding | undefined {
  return seat.holdings.find(
    other =>
      other !== holding &&
      other.cardId !== holding.cardId &&
      companyOf(other.cardId).provides.includes(need)
  );
}

/** Your companies that this one is supplying right now. */
export function customersOf(seat: Seat, supplier: Holding): Holding[] {
  return seat.holdings.filter(
    other =>
      other !== supplier &&
      companyOf(other.cardId).needs.some(
        need => supplierOf(seat, other, need) === supplier
      )
  );
}

/** What a flagship does for one of its owner's other companies. */
export type LinkGain = { flagshipId: string; cash: number; risk: number };

function reaches(seat: Seat, flagship: Holding, holding: Holding): boolean {
  const { link, industry } = companyOf(flagship.cardId);
  if (link?.scope === 'industry')
    return companyOf(holding.cardId).industry === industry;
  return (
    customersOf(seat, flagship).includes(holding) ||
    customersOf(seat, holding).includes(flagship)
  );
}

/** Every flagship of the seat that helps this company; flagships do not help each other. */
function linksTo(seat: Seat, holding: Holding): LinkGain[] {
  const flagships = seat.holdings.filter(held => companyOf(held.cardId).flagship);
  // Asked for every cash flow and risk there is, so the usual case is told apart first.
  if (flagships.length === 0 || companyOf(holding.cardId).flagship) return [];
  return flagships
    .filter(flagship => reaches(seat, flagship, holding))
    .map(({ cardId }) =>
      companyOf(cardId).link?.calms
        ? { flagshipId: cardId, cash: P.FLAG_GUARD, risk: P.FLAG_CALM }
        : { flagshipId: cardId, cash: P.FLAG_LINK, risk: 0 }
    );
}

/** The terminal value a company would have with this much help, by which two are compared. */
function helpedValue(seat: Seat, holding: Holding, gain: LinkGain): number {
  const cashFlow = Math.max(0, flowBeforeLink(seat, holding) + gain.cash);
  const byRisk = !hasSide(seat, 'K') && !scoresLiquidation(holding);
  const risk = Math.max(0, ownRiskOf(seat, holding) - gain.risk);
  return cashFlow * (P.TB - (byRisk ? risk : 0));
}

/** The one flagship link that works on this company: of two, the one that helps it more. */
export function linkOf(seat: Seat, holding: Holding): LinkGain | null {
  return linksTo(seat, holding).reduce<LinkGain | null>((top, gain) => {
    if (!top) return gain;
    const lead = helpedValue(seat, holding, gain) - helpedValue(seat, holding, top);
    return lead > 0 || (lead === 0 && gain.cash > top.cash) ? gain : top;
  }, null);
}

/** Cells on the card's growth track. */
export function trackLength(seat: Seat, holding: Holding): number {
  const card = companyOf(holding.cardId);
  return card.steps1 + card.steps2 + (has(seat, holding, 'tam') ? 1 : 0);
}

/** What a company's current cash flow is made of; the parts add up to `total`. */
export type CashFlowParts = {
  printed: number;
  growth: number;
  efficiency: number;
  /** 0 or below. */
  impairment: number;
  /** For needs your own companies supply. */
  links: number;
  /** What 集中派 adds to those links. */
  focus: number;
  /** What the company's own skill adds to those links. */
  skill: number;
  /** What a flagship of the same owner adds. */
  flagship: number;
  /** What lifts a mature or declining card back to 0. */
  floor: number;
  total: number;
};

type FlowParts = Omit<CashFlowParts, 'flagship' | 'floor' | 'total'>;

/** Everything in a company's cash flow but the help of a flagship. */
function ownFlowParts(seat: Seat, holding: Holding): FlowParts {
  const card = companyOf(holding.cardId);
  const { own } = supplyOf(seat, holding);
  return {
    printed: card.cashFlow,
    growth: card.gains[holding.growth] ?? card.gains.at(-1) ?? 0,
    efficiency: 2 * holding.efficiency,
    impairment: 0 - 2 * holding.impairment,
    links: own * P.LINK,
    focus: hasSide(seat, 'FOC') ? own * P.FOC_ADD : 0,
    skill: card.skill === 'earlyrev' ? own * 2 : 0,
  };
}

function sumOfFlow(parts: FlowParts): number {
  return Object.values(parts).reduce((sum, amount) => sum + amount, 0);
}

function flowBeforeLink(seat: Seat, holding: Holding): number {
  return sumOfFlow(ownFlowParts(seat, holding));
}

export function cashFlowParts(seat: Seat, holding: Holding): CashFlowParts {
  const { stage } = companyOf(holding.cardId);
  const own = ownFlowParts(seat, holding);
  const flagship = linkOf(seat, holding)?.cash ?? 0;
  const sum = sumOfFlow(own) + flagship;
  const mayLose = stage === 'S' || stage === 'G';
  const total = mayLose ? sum : Math.max(sum, 0);
  return { ...own, flagship, floor: total - sum, total };
}

/** Current cash flow: what the card yields a year before traits, macro cards and yearly skills. */
export function cashFlowOf(seat: Seat, holding: Holding): number {
  return cashFlowParts(seat, holding).total;
}

/** The printed risk with markers and upgrades, before it is held to the 0 to 4 it can be. */
function riskSum(seat: Seat, holding: Holding): number {
  const card = companyOf(holding.cardId);
  let drop = upgradesOf(holding);
  if (drop >= 1 && has(seat, holding, 'survival')) drop += 1;
  return card.risk + holding.riskMod - drop;
}

/** The company's risk without what a flagship takes off it. */
export function ownRiskOf(seat: Seat, holding: Holding): number {
  return clamp(riskSum(seat, holding), 0, 4);
}

export function riskOf(seat: Seat, holding: Holding): number {
  return Math.max(0, ownRiskOf(seat, holding) - (linkOf(seat, holding)?.risk ?? 0));
}

export function holdingLimit(seat: Seat): number {
  return (
    P.HOLD + (hasSide(seat, 'DIV') ? 1 : 0) - (hasSide(seat, 'FOC') ? 1 : 0)
  );
}

/** The philosophy side that bans buying a card, whether from hand or by takeover; null when none does. */
export function acquireBan(table: Table, seat: Seat, card: CompanyCard): SideId | null {
  const multiple = table.multiples[card.industry];
  const base = table.bases[card.industry];
  if (hasSide(seat, 'G') && card.stage === 'D') return 'G';
  if (hasSide(seat, 'V') && card.stage === 'S') return 'V';
  if (hasSide(seat, 'CON') && multiple > base + P.CON_TOL * P.MSTEP) return 'CON';
  if (hasSide(seat, 'MOM') && multiple < base) return 'MOM';
  return null;
}

export function mayAcquire(table: Table, seat: Seat, card: CompanyCard): boolean {
  return acquireBan(table, seat, card) === null;
}

export function hasRoom(seat: Seat): boolean {
  return seat.holdings.length < holdingLimit(seat);
}

/** What can take money off a purchase: a philosophy side, a company skill or 流动性折价. */
export type PriceCut = {
  by: 'V' | 'N' | 'CON' | 'incubator' | 'distress' | 'illiq';
  amount: number;
};

export type PriceParts = {
  base: number;
  /** The industry's multiple now. */
  market: number;
  /** The multiple this card is read at; the card's own skill can lower it. */
  multiple: number;
  /** What buying straight from the company section adds to the multiple. */
  premium: number;
  /** `base` times the multiple with the premium, the price before any cut. */
  list: number;
  cuts: PriceCut[];
  /** The cuts never take the price below this. */
  floor: number;
  price: number;
};

function readMultiple(table: Table, card: CompanyCard): number {
  const market = table.multiples[card.industry];
  if (card.skill === 'deep') return P.MMIN;
  if (card.skill === 'lowbeta')
    return Math.min(market, table.bases[card.industry]);
  return market;
}

function priceCuts(
  table: Table,
  seat: Seat,
  card: CompanyCard,
  illiquidity: boolean
): PriceCut[] {
  const base = table.bases[card.industry];
  const market = table.multiples[card.industry];
  const cuts: PriceCut[] = [];
  if (hasSide(seat, 'V') && card.stage === 'M')
    cuts.push({ by: 'V', amount: P.V_M });
  if (hasSide(seat, 'V') && card.stage === 'D')
    cuts.push({ by: 'V', amount: P.V_D });
  if (hasSide(seat, 'N') && market <= base)
    cuts.push({ by: 'N', amount: card.priceBase });
  if (hasSide(seat, 'CON') && market < base)
    cuts.push({ by: 'CON', amount: P.CON_DISC });
  if (card.stage === 'S' && skillHolder(seat, 'incubator'))
    cuts.push({ by: 'incubator', amount: 6 });
  if (card.stage === 'D' && skillHolder(seat, 'distress'))
    cuts.push({ by: 'distress', amount: 6 });
  if (illiquidity) cuts.push({ by: 'illiq', amount: card.priceBase });
  return cuts;
}

/**
 * How the price of buying the card comes about. Conditions read the multiple before the
 * purchase moves it. With `premium` it is read a cell higher than from hand, past the end
 * of the track if need be.
 */
export function purchaseParts(
  table: Table,
  seat: Seat,
  card: CompanyCard,
  illiquidity = false,
  atPremium = false
): PriceParts {
  const multiple = readMultiple(table, card);
  const premium = atPremium ? P.PREM_COLS * P.MSTEP : 0;
  const list = card.priceBase * (multiple + premium);
  const cuts = priceCuts(table, seat, card, illiquidity);
  const floor = Math.max(1, Math.ceil(list / 2));
  const cut = cuts.reduce((sum, { amount }) => sum + amount, 0);
  return {
    base: card.priceBase,
    market: table.multiples[card.industry],
    multiple,
    premium,
    list,
    cuts,
    floor,
    price: Math.max(floor, list - cut),
  };
}

/** What buying the card costs, from hand or, at a premium, from the company section. */
export function purchasePrice(
  table: Table,
  seat: Seat,
  card: CompanyCard,
  illiquidity = false,
  atPremium = false
): number {
  return purchaseParts(table, seat, card, illiquidity, atPremium).price;
}

/** The base the market prices a held company on when it is sold, taken over or diluted. */
export function saleBase(seat: Seat, holding: Holding): number {
  const card = companyOf(holding.cardId);
  const cashFlow = cashFlowOf(seat, holding);
  if (card.stage === 'S' || card.stage === 'G') {
    const story =
      has(seat, holding, 'story') && stageOf(holding) !== 'M' ? 3 : 0;
    return Math.max(card.priceBase, cashFlow) + story;
  }
  return Math.max(0, card.priceBase + (cashFlow - card.cashFlow));
}

export function salePrice(
  table: Table,
  seat: Seat,
  holding: Holding,
  controlPremium = false
): number {
  const card = companyOf(holding.cardId);
  const stage = stageOf(holding);
  let multiple = table.multiples[card.industry];
  if (has(seat, holding, 'lowbeta'))
    multiple = Math.max(multiple, table.bases[card.industry]);
  if (has(seat, holding, 'target'))
    multiple = Math.min(P.MMAX, multiple + P.MSTEP);
  if (controlPremium) multiple = Math.min(P.MMAX, multiple + P.MSTEP);
  let price = saleBase(seat, holding) * multiple;
  if (has(seat, holding, 'premium')) price += 4 * holding.growth;
  if (has(seat, holding, 'sotp')) price += 8;
  if (has(seat, holding, 'consol')) price += 6;
  if (has(seat, holding, 'carveout')) price += 4;
  if (has(seat, holding, 'licenseOut'))
    price +=
      4 *
      seat.holdings.filter(
        other =>
          other !== holding && companyOf(other.cardId).industry === 'H'
      ).length;
  if (hasSide(seat, 'SHORT')) price += 6;
  if (table.macro === 'ipo' && (stage === 'S' || stage === 'G')) price += 6;
  return price;
}

/**
 * The ask (公布价): all the cash the bank pays for this sale, before any debt is repaid. It
 * is what a sale to the bank fetches and what another player's offer has to beat.
 */
export function askOf(
  table: Table,
  seat: Seat,
  holding: Holding,
  controlPremium = false
): number {
  return (
    salePrice(table, seat, holding, controlPremium) +
    salvageCash(seat, holding.cardId)
  );
}

/** 残值: what another of your companies pays you when this one leaves by your choice. */
export function salvageCash(seat: Seat, leavingCardId: string): number {
  const salvage = skillHolder(seat, 'salvage');
  return salvage && salvage.cardId !== leavingCardId ? 5 : 0;
}

/** The highest offer a player with this much cash may make for a company on sale. */
export function highestOffer(ask: number, base: number, cash: number): number {
  return Math.min(cash, ask + Math.max(P.ASK_MIN, base * P.ASK_BASES));
}

/**
 * What was paid for a company, as far as it counts: what was offered above the ask, or above
 * the lowest hostile offer possible, never does.
 */
export function countedPrice({ pricePaid, ask, lowestOffer }: Holding): number {
  return Math.min(pricePaid, ask ?? pricePaid, lowestOffer ?? pricePaid);
}

/** The liquidation value printed on the card, as it stands now. */
export function printedLiquidation(holding: Holding): number {
  return holding.liquidationSpent ? 0 : companyOf(holding.cardId).liquidation;
}

export function liquidationValue(
  seat: Seat,
  holding: Holding,
  exitOption = false
): number {
  let value = printedLiquidation(holding);
  if (has(seat, holding, 'hidden') && holding.age >= 1) value *= 2;
  if (has(seat, holding, 'shell')) value += 8;
  if (has(seat, holding, 'realty')) value += 4 * holding.impairment;
  if (has(seat, holding, 'breakup')) value += 4;
  if (has(seat, holding, 'replace'))
    value = Math.max(value, countedPrice(holding));
  if (exitOption) value += 6;
  return value;
}

export function dilutionMarkers(holding: Holding): number {
  return (holding.diluted ? 1 : 0) + holding.pillMarkers;
}

/** Whether the company scores its liquidation value, being in decline and not restructured. */
function scoresLiquidation(holding: Holding): boolean {
  return stageOf(holding) === 'D' && !holding.restructured;
}

/** An unrestructured declining company: half its liquidation value with one marker, 0 with more. */
function dilutedLiquidation(holding: Holding): number {
  const value = printedLiquidation(holding);
  const markers = dilutionMarkers(holding);
  if (markers === 0) return value;
  return markers === 1 ? Math.floor(value / 2) : 0;
}

export type TerminalParts = {
  /** Where the multiple comes from; `liquidation` when the company scores that instead. */
  by: 'risk' | 'K' | 'relval' | 'liquidation';
  cashFlow: number;
  risk: number;
  /** The multiple before dilution markers; 0 when none is read. */
  multiple: number;
  /** Dilution markers of both kinds, and what they take off the multiple together. */
  markers: number;
  lost: number;
  value: number;
};

function terminalMultiple(
  table: Table,
  seat: Seat,
  holding: Holding
): Pick<TerminalParts, 'by' | 'multiple'> {
  const { industry } = companyOf(holding.cardId);
  const market = table.multiples[industry];
  const byRisk = P.TB - riskOf(seat, holding);
  if (hasSide(seat, 'K'))
    return {
      by: 'K',
      multiple: has(seat, holding, 'lowbeta')
        ? Math.max(market, table.bases[industry])
        : market,
    };
  return market > byRisk && has(seat, holding, 'relval')
    ? { by: 'relval', multiple: market }
    : { by: 'risk', multiple: byRisk };
}

/** How the points a company scores at the end come about, as it stands now. */
export function terminalParts(
  table: Table,
  seat: Seat,
  holding: Holding
): TerminalParts {
  const cashFlow = cashFlowOf(seat, holding);
  const markers = dilutionMarkers(holding);
  const risk = riskOf(seat, holding);
  if (scoresLiquidation(holding))
    return {
      by: 'liquidation',
      cashFlow,
      risk,
      multiple: 0,
      markers,
      lost: 0,
      value: dilutedLiquidation(holding),
    };
  const { by, multiple } = terminalMultiple(table, seat, holding);
  const lost = P.DIL_TM * markers;
  const value = Math.max(0, Math.max(cashFlow, 0) * (multiple - lost));
  return { by, cashFlow, risk, multiple, markers, lost, value };
}

/** What the company scores at the end, and the multiple that was read. */
export function terminalValue(
  table: Table,
  seat: Seat,
  holding: Holding
): { value: number; multiple: number } {
  const { value, multiple } = terminalParts(table, seat, holding);
  return { value, multiple };
}

/** Debt markers the company could still take. */
export function debtRoom(table: Table, seat: Seat, holding: Holding): number {
  const stage = stageOf(holding);
  if (stage !== 'M' && stage !== 'D') return 0;
  const per =
    P.DEBT_PER_C - (hasSide(seat, 'L') ? 1 : 0) + (table.regulation ? 2 : 0);
  let cap = Math.min(
    2,
    Math.floor(Math.max(0, cashFlowOf(seat, holding)) / per)
  );
  if (companyOf(holding.cardId).industry === 'F') cap = Math.min(2, cap + 1);
  if (has(seat, holding, 'license')) cap += 1;
  return Math.max(0, cap - holding.debt);
}

export function mayIssueDebt(table: Table, seat: Seat): boolean {
  return !hasSide(seat, 'E') && table.macro !== 'credit';
}

export function debtProceeds(table: Table, seat: Seat): number {
  return (
    P.DEBT +
    (table.macro === 'cut' ? 6 : 0) +
    (skillHolder(seat, 'collateral') ? 8 : 0) +
    (hasSide(seat, 'L') ? P.L_CASH : 0)
  );
}

/** Interest one debt marker on this company costs this year. */
export function interestPerMarker(
  table: Table,
  seat: Seat,
  holding: Holding
): number {
  const regular = Math.max(0, P.INT_C + riskOf(seat, holding) + table.rate);
  return regular + (table.macro === 'hike' ? 2 : 0);
}

export function interestDue(table: Table, seat: Seat): number {
  let total = 0;
  for (const holding of seat.holdings)
    total += holding.debt * interestPerMarker(table, seat, holding);
  if (hasSide(seat, 'L')) total -= 2;
  if (skillHolder(seat, 'rating')) total -= 3;
  return Math.max(0, total);
}

export function mayIssueEquity(seat: Seat, holding: Holding): boolean {
  if (hasSide(seat, 'L')) return false;
  return stageOf(holding) !== 'D' && dilutionMarkers(holding) === 0;
}

export function equityProceeds(
  table: Table,
  seat: Seat,
  holding: Holding
): number {
  const { industry } = companyOf(holding.cardId);
  const stage = stageOf(holding);
  const mood = Math.sign(table.multiples[industry] - table.bases[industry]);
  return (
    Math.max(saleBase(seat, holding), 1) * (1 + mood) +
    (stage === 'S' || stage === 'G' ? P.EQ_SG : 0) +
    (hasSide(seat, 'E') ? P.E_BONUS : 0) +
    (skillHolder(seat, 'roadshow') ? 4 : 0) +
    (table.macro === 'bull' ? 4 : 0)
  );
}

/**
 * What buying back one dilution marker costs: the sale base read a cell below the industry
 * multiple, and more for a company still growing. 回购计划 takes some off, down to a floor
 * that never makes a cheap one dearer.
 */
export function buybackPrice(table: Table, seat: Seat, holding: Holding): number {
  const { industry } = companyOf(holding.cardId);
  const stage = stageOf(holding);
  const multiple = Math.max(P.MMIN, table.multiples[industry] - P.BB_COLS * P.MSTEP);
  const full =
    Math.max(saleBase(seat, holding), 1) * multiple +
    (stage === 'S' || stage === 'G' ? P.BB_SG : 0);
  return skillHolder(seat, 'buyback')
    ? Math.min(full, Math.max(P.BB_MIN, full - P.BB_CUT))
    : full;
}

/** What one reinvestment payment on this company costs right now; 0 when an effect waives it. */
export function reinvestCost(table: Table, seat: Seat, holding: Holding): number {
  const card = companyOf(holding.cardId);
  const hot = table.multiples[card.industry] > table.bases[card.industry];
  const appetite = macroOf(table.macro).appetite;
  if (
    holding.freeReinvest ||
    (has(seat, holding, 'heat') && hot) ||
    (has(seat, holding, 'round') && seat.issuedEquityThisYear) ||
    (has(seat, holding, 'network') &&
      holding.growth === trackLength(seat, holding) - 1) ||
    (has(seat, holding, 'angel') && holding.growth === 0) ||
    (has(seat, holding, 'blitz') && appetite > 0)
  )
    return 0;
  let cost = card.reinvest;
  if (hasSide(seat, 'G')) cost -= P.G_DISC;
  if (hasSide(seat, 'SHORT')) cost += 3;
  const supplier = skillHolder(seat, 'supplier');
  if (supplier && customersOf(seat, supplier).includes(holding)) cost -= 2;
  if (table.taxCredit) cost -= 2;
  if (table.multiples[card.industry] < table.bases[card.industry])
    cost += P.LOW_R;
  if (has(seat, holding, 'subsidy') && stageOf(holding) === 'S') cost -= 4;
  return Math.max(1, cost);
}

/** What one outsourcing order costs its owner this year. */
export function orderFee(table: Table, seat: Seat): number {
  const doubled = table.macro === 'supply' ? 2 : 1;
  return P.OUT_FEE * doubled * (hasSide(seat, 'DIV') ? 2 : 1);
}

/** What playing a driver card costs, with whichever action. All changes are added up before the floor. */
export function driverCost(
  table: Pick<Table, 'macro'>,
  seat: Seat,
  printed: number
): number {
  const change =
    (table.macro === 'infl' ? P.INFL_DRIVER : 0) +
    (hasSide(seat, 'PAS') ? P.PAS_DRIVER : 0) -
    (hasSide(seat, 'ACT') ? 2 : 0) -
    (skillHolder(seat, 'costLead') ? 2 : 0);
  return Math.max(0, printed + change);
}

/** A macro card never impairs a company behind a moat marker or 巨石搜索's skill. */
export function isMoated(seat: Seat, holding: Holding): boolean {
  if (holding.moat) return true;
  return techShielded(seat, holding);
}

function techShielded(seat: Seat, holding: Holding): boolean {
  return (
    companyOf(holding.cardId).industry === 'T' &&
    skillHolder(seat, 'moat') !== undefined
  );
}

/** What this year's macro card does to the cash a company pays out. */
export function macroAdjusted(
  table: Table,
  seat: Seat,
  holding: Holding,
  cashFlow: number
): number {
  const card = companyOf(holding.cardId);
  const { industry } = card;
  const safe = has(seat, holding, 'defensive');
  const cut = (value: number): number =>
    value > 0 && !safe ? Math.max(0, value - 2) : value;
  switch (table.macro) {
    case 'tax':
      return stageOf(holding) === 'M' ? cashFlow + 2 : cashFlow;
    case 'steady':
      return cashFlow > 0 ? cashFlow + 1 : cashFlow;
    case 'recess':
      return (industry === 'I' || industry === 'R') && cashFlow > 0 && !safe
        ? Math.floor(cashFlow / 2)
        : cashFlow;
    case 'burst':
      return cashFlow < 0 ? cashFlow - 2 : cashFlow;
    case 'credit':
      return industry === 'F' ? cut(cashFlow) : cashFlow;
    case 'panic':
      return riskOf(seat, holding) >= 2 ? cut(cashFlow) : cashFlow;
    case 'boom':
      return industry === 'R' && cashFlow > 0 ? cashFlow + 4 : cashFlow;
    case 'techup':
      return industry === 'T' ? cashFlow + 2 : cashFlow;
    case 'aging':
      return industry === 'H' ? cashFlow + 2 : cashFlow;
    case 'consume':
      return industry === 'C' ? cashFlow + 2 : cashFlow;
    case 'upgrade':
      return industry === 'I' ? cashFlow + 2 : cashFlow;
    case 'finopen':
      return industry === 'F' ? cashFlow + 2 : cashFlow;
    case 'downtrade':
      return industry === 'C' ? cut(cashFlow) : cashFlow;
    case 'trade':
      return industry === 'I' ? cut(cashFlow) : cashFlow;
    case 'ai':
      return card.provides.includes('compute') ? cashFlow + 2 : cashFlow;
    case 'pandemic':
      if (industry === 'H') return cashFlow + 2;
      return industry === 'C' ? cut(cashFlow) : cashFlow;
    case 'energy':
      return card.needs.includes('energy') && !safe ? cashFlow - 2 : cashFlow;
    case 'stimulus':
      return industry === 'I' || industry === 'C' ? cashFlow + 2 : cashFlow;
    default:
      return cashFlow;
  }
}

/** Cash a hold-type skill adds at this year's settlement. */
export function skillIncome(table: Table, seat: Seat, holding: Holding): number {
  if (!skillActive(seat, holding)) return 0;
  const card = companyOf(holding.cardId);
  const { multiples, bases } = table;
  const macro = macroOf(table.macro);
  switch (card.skill) {
    case 'patent': {
      const young = seat.holdings.filter(other => {
        const stage = stageOf(other);
        return other !== holding && (stage === 'S' || stage === 'G');
      });
      return Math.min(P.UTIL_MAX, 2 * young.length);
    }
    case 'haven':
      return Math.min(
        P.UTIL_MAX,
        2 * INDUSTRIES.filter(industry => multiples[industry] < bases[industry])
          .length
      );
    case 'finlev':
      return Math.min(
        4,
        2 * seat.holdings.reduce((sum, other) => sum + other.debt, 0)
      );
    case 'util':
      return Math.min(P.UTIL_MAX, 2 * customersOf(seat, holding).length);
    case 'cyc': {
      const gap = multiples[card.industry] - bases[card.industry];
      if (gap > 0) return 4;
      if (gap < 0) return -Math.min(4, Math.max(0, cashFlowOf(seat, holding)));
      return 0;
    }
    case 'contrarian':
      return multiples.F < bases.F ? 6 : 0;
    case 'defensive':
      return macro.lowersMultiples ? 3 : 0;
    case 'inelastic':
      return macro.appetite < 0 ? 4 : 0;
    case 'yield':
      return seat.acquiredThisYear ? 0 : 3;
    case 'float':
      return P.FLOAT_CASH;
    default:
      return 0;
  }
}

/** Cash the industry trait adds or takes at this year's settlement. */
export function traitIncome(
  table: Table,
  playerIndex: number,
  holding: Holding
): number {
  const seat = table.players[playerIndex];
  const { industry } = companyOf(holding.cardId);
  const cashFlow = cashFlowOf(seat, holding);
  if (cashFlow === 0) return 0;
  const counted = (owner: Seat, other: Holding, wanted: Industry): boolean =>
    companyOf(other.cardId).industry === wanted &&
    cashFlowOf(owner, other) !== 0;
  if (industry === 'R') {
    const total = table.players.reduce(
      (sum, owner) =>
        sum + owner.holdings.filter(other => counted(owner, other, 'R')).length,
      0
    );
    if (total <= P.R_LO) return P.R_UP;
    return total >= P.R_HI ? -2 : 0;
  }
  if (industry === 'T') {
    const flows = table.players.flatMap(owner =>
      owner.holdings
        .filter(other => counted(owner, other, 'T'))
        .map(other => cashFlowOf(owner, other))
    );
    if (flows.length < 2) return 0;
    if (cashFlow >= Math.max(...flows)) return P.T_TOP;
    if (cashFlow <= Math.min(...flows) && !techShielded(seat, holding))
      return -P.T_LOW;
    return 0;
  }
  if (industry === 'I') {
    const mine = seat.holdings.filter(other => counted(seat, other, 'I'));
    if (mine.length >= 3) return P.I_3;
    return mine.length === 2 ? P.I_2 : 0;
  }
  if (industry === 'F') {
    if (table.rate > 0) return P.F_UP;
    return table.rate < 0 ? -P.F_DN : P.F_MID;
  }
  if (industry === 'H') return holding.patents > 0 ? P.PAT : 0;
  return 0;
}

/** Cash the company pays out at this year's settlement; negative means the owner pays. */
export function yearIncome(
  table: Table,
  playerIndex: number,
  holding: Holding
): number {
  const seat = table.players[playerIndex];
  return (
    macroAdjusted(table, seat, holding, cashFlowOf(seat, holding)) +
    skillIncome(table, seat, holding) +
    traitIncome(table, playerIndex, holding)
  );
}

/** What all of a player's companies yield a year, before traits, macro cards and yearly skills. */
export function totalCashFlow(seat: Seat): number {
  return seat.holdings.reduce(
    (sum, holding) => sum + cashFlowOf(seat, holding),
    0
  );
}

export function totalDebt(seat: Seat): number {
  return seat.holdings.reduce((sum, holding) => sum + holding.debt, 0);
}

export function milestoneMet(
  table: Table,
  playerIndex: number,
  id: MilestoneId
): boolean {
  const seat = table.players[playerIndex];
  const { holdings } = seat;
  const sum = (pick: (holding: Holding) => number): number =>
    holdings.reduce((acc, holding) => acc + pick(holding), 0);
  switch (id) {
    case 'tripod':
      return (
        new Set(holdings.map(holding => companyOf(holding.cardId).industry))
          .size >= P.N_TRIPOD
      );
    case 'cashcow':
      return (
        totalCashFlow(seat) >= P.N_FLOW &&
        holdings.every(holding => cashFlowOf(seat, holding) >= 0)
      );
    case 'chain':
      return sum(holding => supplyOf(seat, holding).own) >= P.N_CHAIN;
    case 'exits':
      return seat.exits >= P.N_EXITS && holdings.length >= P.N_EXITHOLD;
    case 'clean':
      return (
        holdings.length >= P.N_CLEAN &&
        holdings.every(
          holding => holding.debt === 0 && dilutionMarkers(holding) === 0
        )
      );
    case 'cycle':
      return new Set(holdings.map(stageOf)).size >= P.N_STAGES;
    case 'lean':
      return sum(holding => holding.efficiency) >= P.N_EFF;
    case 'raised':
      return holdings.some(holding => holding.raisedHere);
    case 'ballast':
      return (
        holdings.filter(holding => ownRiskOf(seat, holding) <= P.N_SAFERISK)
          .length >= P.N_SAFE
      );
  }
}

/**
 * The value of the portfolio: terminal values less debt, with what cards add at the end and
 * what reorganizations take off. Cash is not part of it and only breaks ties.
 */
export function scoreOf(table: Table, playerIndex: number): ScoreLine {
  const seat = table.players[playerIndex];
  const companies = seat.holdings.map(holding => {
    const { value, multiple } = terminalValue(table, seat, holding);
    const bonus = hasSide(seat, 'LONG') && holding.age >= 4 ? P.LONG_PTS : 0;
    return {
      cardId: holding.cardId,
      cashFlow: cashFlowOf(seat, holding),
      multiple,
      value,
      bonus,
    };
  });
  const debt = P.DEBT * totalDebt(seat);
  const reorgPenalty = P.REORG_PTS * seat.reorgs;
  const total =
    companies.reduce((sum, line) => sum + line.value + line.bonus, 0) -
    debt -
    reorgPenalty;
  return {
    playerIndex,
    cash: seat.cash,
    marketPricing: hasSide(seat, 'K'),
    companies,
    debt,
    reorgPenalty,
    total,
  };
}

/** Which elements a company still has to find a supplier for. */
export function missingNeeds(seat: Seat, holding: Holding): Element[] {
  const card = companyOf(holding.cardId);
  const others = seat.holdings.filter(other => other.cardId !== card.id);
  return card.needs.filter(
    need =>
      !holding.orders[need] &&
      !others.some(other => companyOf(other.cardId).provides.includes(need))
  );
}

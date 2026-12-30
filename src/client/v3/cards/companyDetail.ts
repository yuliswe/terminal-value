import { MARKER_ABOUT } from '#src/client/help/text/things';
import { plain } from '#src/client/v3/labels';
import { undilutedValue } from '#src/client/v3/table';
import { written } from '#src/client/v3/unwritten';
import { companyOf } from '#src/v3/cards';
import { REWARDS } from '#src/v3/data/milestones';
import { INDUSTRY_NAME } from '#src/v3/data/names';
import { P } from '#src/v3/data/params';
import { isLocked } from '#src/v3/exit';
import {
  buybackPrice,
  cashFlowParts,
  type CashFlowParts,
  interestPerMarker,
  linkOf,
  liquidationValue,
  ownRiskOf,
  type PriceCut,
  type PriceParts,
  purchaseParts,
  reinvestCost,
  riskOf,
  saleBase,
  salePrice,
  skillActive,
  supplyIndependent,
  terminalParts,
  type TerminalParts,
  terminalValue,
  yearIncome,
} from '#src/v3/rules';
import type { CompanyCard, Holding, Seat } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

/**
 * The lines a help modal shows about the exact spot that was clicked. Every number comes
 * from the rule queries; this file only puts them into sentences.
 */

/** A company on the table: the holding, its owner's seat and where that seat is. */
export type Owned = { holding: Holding; seat: Seat; playerIndex: number };

/** The flagship helping this company, with what it really adds and takes off. */
export type LinkWork = { flagship: CompanyCard; cash: number; risk: number };

export function linkWork({ holding, seat }: Owned): LinkWork | null {
  const link = linkOf(seat, holding);
  if (!link) return null;
  // A risk of 0 has nothing to be taken off.
  const risk = ownRiskOf(seat, holding) - riskOf(seat, holding);
  return { flagship: companyOf(link.flagshipId), cash: link.cash, risk };
}

function linkFlowLines(owned: Owned): string[] {
  const link = linkWork(owned);
  return link ? [`${link.flagship.name}的联动 +${link.cash}`] : [];
}

function linkRiskLines(owned: Owned): string[] {
  const link = linkWork(owned);
  return link && link.risk > 0 ? [`${link.flagship.name}的联动 −${link.risk}`] : [];
}

function flowUnowned(flow: number): string {
  if (flow < 0)
    return `牌面现金流 ${plain(flow)}：买下后每年要付 ${-flow} 现金，直到把它养大。`;
  return `牌面现金流 ${flow}：买下后每年财年结算给你 ${flow} 现金。`;
}

/** The parts of a cash flow as a sum in words, leaving out those that are 0. */
function cashFlowSum(parts: CashFlowParts): string {
  const terms: [string, number][] = [
    ['成长', parts.growth],
    ['效率标记', parts.efficiency],
    ['减值标记', parts.impairment],
    ['配套', parts.links],
    ['集中派', parts.focus],
    ['技能「早期收入」', parts.skill],
    ['联动', parts.flagship],
    ['最低算 0，补上', parts.floor],
  ];
  const rest = terms
    .filter(([, amount]) => amount !== 0)
    .map(([name, amount]) => ` ${amount > 0 ? '+' : '−'} ${name} ${Math.abs(amount)}`);
  return `当前现金流 ${plain(parts.total)} = 牌面 ${plain(parts.printed)}${rest.join('')}。`;
}

export function cashFlowDetail(
  game: GameView,
  card: CompanyCard,
  owned?: Owned
): string[] {
  if (!owned) return [flowUnowned(card.cashFlow)];
  const { holding, seat, playerIndex } = owned;
  return [
    cashFlowSum(cashFlowParts(seat, holding)),
    ...linkFlowLines(owned),
    `如果现在就结算，算上行业特性、宏观牌和技能，它今年给 ${plain(yearIncome(game, playerIndex, holding))} 现金。`,
  ];
}

const CUT_NAMES: Record<PriceCut['by'], string> = {
  V: '投资理念「价值派」',
  N: '投资理念「内在价值派」',
  CON: '投资理念「逆向派」',
  incubator: '公司技能「孵化器」',
  distress: '公司技能「不良资产」',
  illiq: '驱动牌「流动性折价」',
};

/** What 溢价收购 allows, in the words on its milestone. */
const PREMIUM_TEXT = REWARDS.find(({ id }) => id === 'premium')?.text ?? '';

/** How the multiple was read, and the price before any cut. */
function listLines(card: CompanyCard, parts: PriceParts): string[] {
  const { base, market, multiple, premium, list } = parts;
  const industry = INDUSTRY_NAME[card.industry];
  if (multiple === market && premium === 0)
    return [`定价基数 ${base} × ${industry}现在的倍数 ×${market} = ${list}。`];
  return [
    ...(multiple === market
      ? []
      : [
          `${industry}现在的倍数是 ×${market}。这张牌的技能「${card.skillName}」让它按 ×${multiple} 读价。`,
        ]),
    ...(premium > 0 ? [PREMIUM_TEXT] : []),
    `定价基数 ${base} × ${multiple + premium} = ${list}。`,
  ];
}

function cutLines({ cuts, list, floor, price }: PriceParts): string[] {
  if (cuts.length === 0) return ['现在没有折扣。'];
  const full = cuts.reduce((sum, { amount }) => sum + amount, 0);
  return [
    ...cuts.map(({ by, amount }) => `${CUT_NAMES[by]}：−${amount}。`),
    `最低不会低于原价的一半，也就是 ${floor}。`,
    price > list - full
      ? `折扣加起来是 ${full}，减过了头，按最低价付 ${price}。`
      : `${list} − ${full} = ${price}。`,
  ];
}

/** How the price this buyer pays for a card comes about, one line for each step. */
export function purchaseDetail(
  game: GameView,
  card: CompanyCard,
  buyer: Seat,
  atPremium = false
): string[] {
  const parts = purchaseParts(game, buyer, card, false, atPremium);
  return [...listLines(card, parts), ...cutLines(parts)];
}

/** The price strip: what the lit cell says. */
export function stripDetail(
  game: GameView,
  card: CompanyCard,
  owned?: Owned
): string[] {
  const multiple = game.multiples[card.industry];
  return [
    `${INDUSTRY_NAME[card.industry]}现在的行业倍数是 ×${multiple}，价格条读 ${card.priceBase} × ${multiple} = ${card.priceBase * multiple}。`,
    ...(owned ? saleDetail(game, owned) : []),
  ];
}

/** Why a company under a poison pill has no sale price. */
export const PILLED =
  '上面有毒丸标记：不能出售，只能清算。';

const BUYBACK_WAY = '稀释标记可以在「融资」里回购掉，价格见「回购」。';

export function saleDetail(game: GameView, owned: Owned): string[] {
  const { holding, seat } = owned;
  const { industry } = companyOf(holding.cardId);
  const base = saleBase(seat, holding);
  if (holding.pillMarkers > 0) return [PILLED, BUYBACK_WAY];
  if (base <= 0) return ['售价基数是 0：不能出售，只能清算。'];
  return [
    `售价基数 ${base}，${INDUSTRY_NAME[industry]}的行业倍数 ×${game.multiples[industry]}，算上技能和理念，现在出售得 ${salePrice(game, seat, holding)}。`,
    ...(holding.debt > 0
      ? [`上面有 ${holding.debt} 个债务标记，先还 ${P.DEBT * holding.debt}。`]
      : []),
  ];
}

export function riskDetail(
  game: GameView,
  card: CompanyCard,
  owned?: Owned
): string[] {
  const risk = owned ? riskOf(owned.seat, owned.holding) : card.risk;
  return [
    owned ? `现在风险 ${risk}（牌面 ${card.risk}）。` : `风险 ${risk}。`,
    `终值倍数是 ${P.TB} − ${risk} = ${P.TB - risk}。`,
    ...(owned
      ? [
          ...linkRiskLines(owned),
          `在它上面的每个债务标记，今年付 ${interestPerMarker(game, owned.seat, owned.holding)} 利息。`,
        ]
      : []),
  ];
}

const MULTIPLE_SOURCES = {
  K: '投资理念「市场定价派」：终值按行业倍数算，不看风险。',
  relval: '技能「相对估值」：行业倍数比（10 − 风险）高，取行业倍数。',
} as const;

function liquidationLines({ markers, value }: TerminalParts): string[] {
  const lines = ['它是没有重组的衰退期公司，终局按牌上印的清算价值记分。'];
  if (markers === 1) lines.push('有 1 个稀释标记，减半。');
  if (markers > 1) lines.push(`有 ${markers} 个稀释标记，记 0。`);
  return [...lines, `现在记 ${value} 分。`];
}

function flowLines(parts: TerminalParts): string[] {
  const { by, cashFlow, risk, multiple, markers, lost, value } = parts;
  if (cashFlow <= 0)
    return [`当前现金流是 ${plain(cashFlow)}，不是正数，终值记 0。`];
  const read =
    by === 'risk' ? `（${P.TB} − 风险 ${risk}）` : ` 行业倍数 ${multiple} `;
  return [
    ...(by === 'risk' || by === 'liquidation' ? [] : [MULTIPLE_SOURCES[by]]),
    `当前现金流 ${cashFlow} ×${read}= ${cashFlow * multiple}。`,
    ...(markers > 0
      ? [
          `有 ${markers} 个稀释标记，倍数 −${lost}：${cashFlow} ×（${multiple} − ${lost}）${multiple < lost ? '不到 0，记 0' : `= ${value}`}。`,
        ]
      : []),
  ];
}

/** How the points a company would score now come about, and what selling it now fetches. */
export function terminalDetail(game: GameView, owned: Owned): string[] {
  const { holding, seat } = owned;
  const parts = terminalParts(game, seat, holding);
  return [
    ...(parts.by === 'liquidation'
      ? liquidationLines(parts)
      : [...flowLines(parts), cashFlowSum(cashFlowParts(seat, holding))]),
    ...saleDetail(game, owned),
  ];
}

export function reinvestDetail(
  game: GameView,
  card: CompanyCard,
  owned?: Owned
): string[] {
  const lines = [`牌面的再投资是每格 ${card.reinvest}。`];
  if (!owned) return lines;
  const cost = reinvestCost(game, owned.seat, owned.holding);
  return [
    ...lines,
    cost === 0
      ? '现在走下一格不用付钱。'
      : `算上所有加减，现在走下一格要付 ${cost}。`,
  ];
}

export function growthDetail(card: CompanyCard, owned?: Owned): string[] {
  const cells = card.steps1 + card.steps2;
  const walked = owned?.holding.growth ?? 0;
  return [
    `一共 ${cells} 格，已经走了 ${walked} 格。`,
    card.stage === 'S'
      ? `第 ${card.steps1} 格升级为成长期，第 ${cells} 格升级为成熟期，每次升级风险 −1。`
      : `第 ${cells} 格升级为成熟期，风险 −1。`,
    ...Array.from({ length: cells }, (_, index) => index + 1).map(
      cell =>
        `走到第 ${cell} 格：现金流 ${plain(card.cashFlow + card.gains[cell])}（+${card.gains[cell] - card.gains[cell - 1]}）${cell === card.steps1 || cell === cells ? '，升级' : ''}`
    ),
  ];
}

/** Whether the skill works on this company now, and why. */
/** A skill that has been used and cannot be used again for now; the card draws it struck out. */
export function skillSpent({ holding }: Owned): string | null {
  if (holding.onceUsed) return MARKER_ABOUT.onceUsed;
  return holding.skillUsedThisYear ? `今年已经用过。${MARKER_ABOUT.skillUsed}` : null;
}

export function skillState(card: CompanyCard, owned: Owned): string[] {
  const spent = skillSpent(owned);
  return spent ? [spent] : skillSupplied(card, owned);
}

function skillSupplied(card: CompanyCard, { holding, seat }: Owned): string[] {
  if (supplyIndependent(card.skill))
    return ['这个技能不用配齐需要也生效。'];
  if (card.needs.length === 0) return ['它没有需要，技能一直生效。'];
  return [
    skillActive(seat, holding)
      ? '它的需要都配齐了，技能生效。'
      : '它的需要还没有配齐，技能现在不生效。',
  ];
}

/** How long the company has been held, and whether it may leave this year. */
export function heldLines({ holding, seat }: Owned): string[] {
  if (!holding.isNew)
    return [`它在主人手里已经过了 ${holding.age} 次财年结算。`];
  return [
    `它是今年新购的，付了 ${holding.pricePaid} 现金。`,
    isLocked(seat, holding)
      ? '它还在锁定期：过了今年的财年结算才能出售或清算。'
      : '它没有锁定期，今年就可以退出。',
  ];
}

export function liquidationDetail(card: CompanyCard, owned?: Owned): string[] {
  if (!owned) return [`牌面的清算价值是 ${card.liquidation}。`];
  const { holding, seat } = owned;
  return [
    `现在清算它得 ${liquidationValue(seat, holding)} 现金（牌面 ${card.liquidation}）。`,
    ...heldLines(owned),
  ];
}

export function baseDetail(card: CompanyCard, owned?: Owned): string[] {
  const lines = [`这家公司的定价基数是 ${card.priceBase}。`];
  if (owned)
    lines.push(`它现在的售价基数是 ${saleBase(owned.seat, owned.holding)}。`);
  return lines;
}

export function debtDetail(game: GameView, owned: Owned): string[] {
  const { holding, seat } = owned;
  const each = interestPerMarker(game, seat, holding);
  return [
    `上面有 ${holding.debt} 个债务标记，今年每个付 ${each} 利息，终局每个 −${P.DEBT} 分。`,
  ];
}

export function dilutionDetail(game: GameView, owned: Owned): string[] {
  const { holding, seat } = owned;
  const { value } = terminalValue(game, seat, holding);
  const without = undilutedValue(game, seat, holding);
  const { diluted, pillMarkers } = holding;
  return [
    ...(diluted ? ['增发放的稀释标记 1 个。'] : []),
    ...(pillMarkers > 0 ? [`毒丸标记 ${pillMarkers} 个。`, PILLED] : []),
    `它的终值因为稀释标记少了 ${without - value} 分：${without} → ${value}。`,
    BUYBACK_WAY,
    ...written('buybackPriceNow', buybackPrice(game, seat, holding)),
  ];
}

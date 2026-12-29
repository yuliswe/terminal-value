import { plain } from '#src/client/v3/labels';
import { type NeedState, undilutedValue } from '#src/client/v3/table';
import { companyOf } from '#src/v3/cards';
import { ELEMENT_NAME, INDUSTRY_NAME } from '#src/v3/data/names';
import { P } from '#src/v3/data/params';
import {
  cashFlowOf,
  dilutionMarkers,
  interestPerMarker,
  liquidationValue,
  purchasePrice,
  reinvestCost,
  riskOf,
  saleBase,
  salePrice,
  skillActive,
  supplyOf,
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

function flowUnowned(flow: number): string {
  if (flow < 0)
    return `牌面现金流 ${plain(flow)}：买下后每年要付 ${-flow} 现金，直到把它养大。`;
  return `牌面现金流 ${flow}：买下后每年财年结算给你 ${flow} 现金。`;
}

export function cashFlowDetail(
  game: GameView,
  card: CompanyCard,
  owned?: Owned
): string[] {
  if (!owned) return [flowUnowned(card.cashFlow)];
  const { holding, seat, playerIndex } = owned;
  const flow = cashFlowOf(seat, holding);
  const gain = card.gains[holding.growth] ?? 0;
  const { own } = supplyOf(seat, holding);
  const markers = 2 * (holding.efficiency - holding.impairment);
  const supply = flow - card.cashFlow - gain - markers;
  return [
    `当前现金流 ${plain(flow)}。`,
    `牌面 ${plain(card.cashFlow)}，增长 +${gain}，效率标记 ${holding.efficiency} 个 +${2 * holding.efficiency}，减值标记 ${holding.impairment} 个 −${2 * holding.impairment}。`,
    ...(own > 0 ? [`自己配套 ${own} 个需要，+${supply}。`] : []),
    `如果现在就结算，算上行业特性、宏观牌和技能，它今年给 ${plain(yearIncome(game, playerIndex, holding))} 现金。`,
  ];
}

export function priceDetail(
  game: GameView,
  card: CompanyCard,
  viewer: Seat | null
): string[] {
  const multiple = game.multiples[card.industry];
  const lines = [
    `${INDUSTRY_NAME[card.industry]}现在的行业倍数是 ×${multiple}，价格条读 ${card.priceBase} × ${multiple} = ${card.priceBase * multiple}。`,
  ];
  if (viewer)
    lines.push(
      `算上你的理念、公司技能和这张牌自己的技能，你现在买要付 ${purchasePrice(game, viewer, card)}。`
    );
  return lines;
}

/** Why a company under a poison pill has no sale price. */
export const PILLED =
  '上面有毒丸标记：不能出售，只能清算。用「回购」把毒丸标记全部拿掉后，才能再出售。';

export function saleDetail(game: GameView, owned: Owned): string[] {
  const { holding, seat } = owned;
  const { industry } = companyOf(holding.cardId);
  const base = saleBase(seat, holding);
  if (holding.pillMarkers > 0) return [PILLED];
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
  if (!owned)
    return [`风险 ${card.risk}，终值倍数是 ${P.TB} − ${card.risk} = ${P.TB - card.risk}。`];
  const { holding, seat } = owned;
  const risk = riskOf(seat, holding);
  const { value, multiple } = terminalValue(game, seat, holding);
  const markers = dilutionMarkers(holding);
  return [
    `现在风险 ${risk}（牌面 ${card.risk}）。`,
    multiple === 0
      ? `它是没有重组的衰退期公司，终局按清算价值记 ${value} 分。`
      : `终局按 现金流 ${plain(cashFlowOf(seat, holding))} × ${multiple} 算，现在值 ${value} 分。`,
    ...(markers > 0
      ? [`上面有 ${markers} 个稀释标记，已经从这个数里扣掉。`]
      : []),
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

export function skillDetail(card: CompanyCard, owned?: Owned): string[] {
  const lines = [
    `${card.skillName}（${card.skillEnglish}）：${card.skillText}`,
  ];
  if (owned)
    lines.push(
      skillActive(owned.seat, owned.holding)
        ? '它的需要都配齐了，技能生效。'
        : '它的需要还没有配齐，技能现在不生效。'
    );
  return lines;
}

export function liquidationDetail(card: CompanyCard, owned?: Owned): string[] {
  if (!owned) return [`牌面的清算价值是 ${card.liquidation}。`];
  return [
    `现在清算它得 ${liquidationValue(owned.seat, owned.holding)} 现金（牌面 ${card.liquidation}）。`,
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
  return [
    `它的终值因为稀释标记少了 ${without - value} 分：${without} → ${value}。`,
  ];
}

export function pillDetail(game: GameView, owned: Owned): string[] {
  return [
    `上面有 ${owned.holding.pillMarkers} 个毒丸标记。`,
    ...dilutionDetail(game, owned),
    PILLED,
  ];
}

export function needDetail(states: NeedState[]): string[] {
  return states.map(state => `${ELEMENT_NAME[state.need]}：${state.text}`);
}

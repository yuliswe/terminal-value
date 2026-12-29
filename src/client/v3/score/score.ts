import type { About } from '#src/client/help/about';
import { FIGURES } from '#src/client/help/text/things';
import { plain, signed } from '#src/client/v3/labels';
import { undilutedValue } from '#src/client/v3/table';
import { companyOf } from '#src/v3/cards';
import { findHolding } from '#src/v3/rules';
import type { ScoreLine } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

export type CompanyLine = ScoreLine['companies'][number];

/** 1 for the leader. On the same total the player with more cash is ahead. */
export function placeOf(lines: ScoreLine[], playerIndex: number): number {
  const mine = lines[playerIndex];
  const ahead = lines.filter(
    line =>
      line.total > mine.total ||
      (line.total === mine.total && line.cash > mine.cash)
  );
  return 1 + ahead.length;
}

/** The names of everyone in first place. */
export function winnersText(game: GameView): string {
  return game.players
    .filter((_, index) => placeOf(game.scores, index) === 1)
    .map(player => player.name)
    .join('、');
}

/** Everyone's score line, best first. */
export function ranked(lines: ScoreLine[]): ScoreLine[] {
  return [...lines].sort((a, b) => b.total - a.total || b.cash - a.cash);
}

/** What the dilution markers on a company take off its terminal value. */
export function dilutionLoss(
  game: GameView,
  playerIndex: number,
  company: CompanyLine
): number {
  const seat = game.players[playerIndex];
  const holding = findHolding(seat, company.cardId);
  if (!holding || company.atCost) return 0;
  return undilutedValue(game, seat, holding) - company.value;
}

export type ScoreRows = {
  cash: number;
  value: number;
  dilution: number;
  debt: number;
  milestones: number;
  bonus: number;
  owed: number;
  reorg: number;
};

/** The rows of the score sheet, in the order of a DCF; they add up to the total. */
export function scoreRows(game: GameView, line: ScoreLine): ScoreRows {
  const add = (pick: (company: CompanyLine) => number): number =>
    line.companies.reduce((sum, company) => sum + pick(company), 0);
  const dilution = add(company =>
    dilutionLoss(game, line.playerIndex, company)
  );
  return {
    cash: line.cash,
    value: add(company => company.value) + dilution,
    dilution: 0 - dilution,
    debt: 0 - line.debt,
    milestones: line.milestonePoints,
    bonus: add(company => company.bonus),
    owed: 0 - line.owed,
    reorg: 0 - line.reorgPenalty,
  };
}

export const ROW_NAMES: Record<keyof ScoreRows, string> = {
  cash: '① 现金',
  value: '② 终值',
  dilution: '③ 稀释',
  debt: '④ 债务',
  milestones: '⑤ 里程碑',
  bonus: '⑥ 长线派加分',
  owed: '⑦ 欠款',
  reorg: '⑧ 破产重组',
};

/** The name of row two: a 市场定价派 player is scored by price, not by terminal value. */
export function rowName(row: keyof ScoreRows, line: ScoreLine): string {
  return row === 'value' && line.marketPricing ? '② 市场定价' : ROW_NAMES[row];
}

/** What a company scores before its dilution markers, which have a row of their own. */
export function grossValue(
  game: GameView,
  playerIndex: number,
  company: CompanyLine
): number {
  return company.value + dilutionLoss(game, playerIndex, company);
}

/** How a company's points come about, in words. */
export function companySum(company: CompanyLine): string {
  if (company.atCost) return '今年新购，按付出的现金';
  if (company.multiple === 0) return '衰退期，按清算价值';
  if (company.cashFlow <= 0) return `现金流 ${plain(company.cashFlow)}，记 0`;
  return `现金流 ${company.cashFlow} × ${company.multiple}`;
}

/** Rows a score always has; the others only show when they are not 0. */
const ALWAYS: (keyof ScoreRows)[] = ['cash', 'value', 'milestones'];

export function shownRows(rows: ScoreRows): (keyof ScoreRows)[] {
  const all = Object.keys(ROW_NAMES) as (keyof ScoreRows)[];
  return all.filter(row => ALWAYS.includes(row) || rows[row] !== 0);
}

function companyDetail(
  game: GameView,
  playerIndex: number,
  company: CompanyLine
): string {
  const { name } = companyOf(company.cardId);
  const value = grossValue(game, playerIndex, company);
  return `　${name}：${companySum(company)} → ${value}`;
}

/** One player's score, row by row, as lines for the rules modal. */
function scoreLines(game: GameView, line: ScoreLine): string[] {
  const rows = scoreRows(game, line);
  return [
    ...shownRows(rows).flatMap(row => [
      `${rowName(row, line)} ${row === 'cash' || row === 'value' ? plain(rows[row]) : signed(rows[row])}`,
      ...(row === 'value'
        ? line.companies.map(company =>
            companyDetail(game, line.playerIndex, company)
          )
        : []),
    ]),
  ];
}

/** What the popup on a player's score says. */
export function scoreAbout(game: GameView, line: ScoreLine): About {
  const { name } = game.players[line.playerIndex];
  return {
    title: `${name} ${plain(line.total)} 分`,
    kind: '现在的分数',
    explain: [FIGURES.score],
    state: scoreLines(game, line),
  };
}

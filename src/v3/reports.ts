import { cardNameOf, reportCardId } from '#src/v3/cards';
import { INDUSTRY_NAME } from '#src/v3/data/names';
import { P } from '#src/v3/data/params';
import { note } from '#src/v3/effects';
import { moveMultiple } from '#src/v3/macro';
import type { GameState } from '#src/v3/state';
import type { Report, ReportDirection, Stake } from '#src/v3/types';

export const REPORT_NAME: Record<ReportDirection, string> = {
  short: '做空报告',
  long: '买入评级',
};
export const OPENING_NAME: Record<ReportDirection, string> = {
  short: '做空',
  long: '做多',
};
/** Which way a report moves its multiple, and the word for each way. */
const WAY: Record<ReportDirection, 1 | -1> = { short: -1, long: 1 };
const MOVED: Record<ReportDirection, string> = { short: '降', long: '升' };
const WALKED_BACK: Record<ReportDirection, string> = { short: '回升', long: '回落' };

/** All the money on a report. */
export function pooled(report: Pick<Report, 'stakes'>): number {
  return report.stakes.reduce((sum, stake) => sum + stake.amount, 0);
}

/** The money one player has on open reports. It is nobody's cash until they are revealed. */
export function stakedBy(
  reports: Pick<Report, 'stakes'>[],
  playerIndex: number
): number {
  return reports
    .flatMap(report => report.stakes)
    .reduce(
      (sum, stake) => sum + (stake.playerIndex === playerIndex ? stake.amount : 0),
      0
    );
}

export function isStake(amount: number): boolean {
  return P.STAKES.some(stake => stake === amount);
}

/** Puts a player's money on the report; every full 12 in the pool moves the multiple. */
export function putMoney(state: GameState, report: Report, stake: Stake): void {
  const { industry, direction } = report;
  state.players[stake.playerIndex].cash -= stake.amount;
  report.stakes.push(stake);
  const cells = Math.floor(pooled(report) / P.CELL_CASH);
  const more = cells - report.cells;
  report.cells = cells;
  if (more === 0) return;
  const moved = moveMultiple(state, industry, WAY[direction] * more);
  report.moved += moved;
  const what = moved > 0 ? `${MOVED[direction]} ${moved} 格` : '已经到头，不再走';
  note(state, null, `${INDUSTRY_NAME[industry]}倍数${what}`);
}

function nameAt(state: GameState, playerIndex: number): string {
  return state.players[playerIndex].name;
}

/** A real report: two more cells, and the bank pays everyone on it by the head count. */
function settleReal(state: GameState, report: Report): string {
  const { industry, direction, stakes, opener, cardId } = report;
  const moved = moveMultiple(state, industry, WAY[direction] * P.REAL_CELLS);
  const paid = stakes.map(({ playerIndex, amount }) => {
    const bonus = playerIndex === opener ? P.OPEN_BONUS : 0;
    const payout = amount * (stakes.length + bonus);
    state.players[playerIndex].cash += payout;
    return `${nameAt(state, playerIndex)} 收 ${payout}`;
  });
  state.settledReports.push(cardId);
  const trade = INDUSTRY_NAME[industry];
  const move =
    moved > 0 ? `倍数再${MOVED[direction]} ${moved} 格` : '倍数已经到头，不再走';
  return `真的${trade}${REPORT_NAME[direction]}。${trade}${move}。${paid.join('，')}。`;
}

/** What share of their stake the opener of a fake loses to the bank. */
function openerLoss(state: GameState): number {
  return state.players.length === 2 ? P.OPEN_LOSE2 : P.OPEN_LOSE;
}

/** A fake: the multiple walks back, and the followers' losses go to the opener. */
function settleFake(state: GameState, report: Report): string {
  const { industry, direction, stakes, opener, cardId } = report;
  const moved = moveMultiple(state, industry, -WAY[direction] * report.moved);
  const [own, ...followers] = stakes;
  const cheated = followers.map(({ playerIndex, amount }) => {
    const lost = amount * P.FOL_LOSE;
    state.players[playerIndex].cash += amount - lost;
    return { lost, text: `${nameAt(state, playerIndex)} 被骗走 ${lost}` };
  });
  const back = own.amount * (1 - openerLoss(state));
  const taken = cheated.reduce((sum, { lost }) => sum + lost, 0);
  const player = state.players[opener];
  player.cash += back + taken;
  player.hand.push(cardId);
  const move =
    moved > 0
      ? `${INDUSTRY_NAME[industry]}倍数${WALKED_BACK[direction]} ${moved} 格。`
      : '';
  const losses = cheated.map(({ text }) => text).join('，');
  const opened = `${player.name} 退回 ${back}${taken > 0 ? `，收下 ${taken}` : ''}。`;
  return `假的，是${cardNameOf(cardId)}。${move}${losses ? `${losses}；` : ''}${opened}`;
}

function settleReport(state: GameState, report: Report): void {
  const { industry, direction, cardId, opener } = report;
  const real = cardId === reportCardId(industry, direction);
  const result = (real ? settleReal : settleFake)(state, report);
  note(state, null, `翻开 ${nameAt(state, opener)} 的牌：${result}`, 'settlement');
}

/** Turns over every open report, in the order they were opened, settling each in full. */
export function revealReports(state: GameState): void {
  const { reports } = state;
  state.reports = [];
  for (const report of reports) settleReport(state, report);
}

import type { About } from '#src/client/help/about';
import { cardNameOf, cardOf } from '#src/v3/cards';
import { INDUSTRY_NAME } from '#src/v3/data/names';
import { OPENING_NAME, pooled, REPORT_NAME } from '#src/v3/reports';
import type { ReportDirection } from '#src/v3/types';
import type { GameView, ReportView } from '#src/v3/view';

/** What the client says about research reports: the open ones and those already revealed. */

export const ARROWS: Record<ReportDirection, string> = { short: '▼', long: '▲' };
const MOVES: Record<ReportDirection, string> = { short: '降', long: '升' };

/** What its opener says the card is. */
export function claimText({ industry, direction }: ReportView): string {
  return `${INDUSTRY_NAME[industry]}的${REPORT_NAME[direction]}`;
}

/** Who put how much on it, the opener first. */
export function stakeLines(game: GameView, { opener, stakes }: ReportView): string[] {
  return stakes.map(({ playerIndex, amount }) => {
    const { name } = game.players[playerIndex];
    return playerIndex === opener
      ? `${name}（起手）押 ${amount}`
      : `${name} 跟 ${amount}`;
  });
}

function movedLine({ industry, direction, moved }: ReportView): string {
  const trade = INDUSTRY_NAME[industry];
  return moved === 0
    ? `还没有让${trade}倍数走动`
    : `已经让${trade}倍数${MOVES[direction]}了 ${moved} 格`;
}

/** What the popup on a face-down report says. Only its opener is told which card it is. */
export function reportAbout(game: GameView, report: ReportView): About {
  const { name } = game.players[report.opener];
  return {
    title: '扣着的报告',
    kind: `研究报告 · ${INDUSTRY_NAME[report.industry]}`,
    explain: [
      `${name} 起手${OPENING_NAME[report.direction]}，扣了一张牌，说是${claimText(report)}。`,
    ],
    state: [
      ...stakeLines(game, report),
      `牌上一共 ${pooled(report)}`,
      movedLine(report),
      ...(report.cardId === null ? [] : [`你扣的是：${cardNameOf(report.cardId)}`]),
    ],
  };
}

/** The reports revealed as real so far, in one line; empty while there is none. */
export function revealedText({ settledReports }: GameView): string {
  const names = settledReports.map(cardId => {
    const card = cardOf(cardId);
    if (card.kind !== 'driver' || !card.industry) return cardNameOf(cardId);
    return `${INDUSTRY_NAME[card.industry]}${card.type === 'short' ? '做空' : '买入'}`;
  });
  return names.length > 0 ? `已翻出的真报告：${names.join('、')}` : '';
}

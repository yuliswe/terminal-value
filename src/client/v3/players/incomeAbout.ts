import type { About } from '#src/client/help/about';
import type { HelpTopicId } from '#src/client/help/types';
import { plain, signed } from '#src/client/v3/labels';
import { companyOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import type { IncomeKind, IncomeLine, IncomePart } from '#src/v3/income';
import { interestPerMarker } from '#src/v3/rules';
import type { GameView } from '#src/v3/view';

export const INCOME_LABEL: Record<IncomeKind, string> = {
  cashFlow: '现金流',
  macro: '宏观',
  trait: '行业',
  skill: '技能',
  interest: '利息',
  orders: '外购',
  supply: '供货',
  tile: '理念',
};

/** The rule each part comes from, folded under the lines about this player. */
export const INCOME_TOPIC: Record<IncomeKind, HelpTopicId> = {
  cashFlow: 'cashFlow',
  macro: 'macro',
  trait: 'trait',
  skill: 'skill',
  interest: 'debt',
  orders: 'order',
  supply: 'order',
  tile: 'philosophy',
};

const EXPLAIN: Record<IncomeKind, string> = {
  cashFlow:
    '所有公司的当前现金流加在一起。财年结算第 2 步，每家公司按它的现金流付钱给主人，是负数的由主人付。',
  macro: '今年的宏观牌让一些公司这一年多拿或少拿现金。只管今年，明年换了宏观牌就没有了。',
  trait:
    '行业特性每年结算时给公司加钱或扣钱：制造业看自己有几家，科技业看现金流在全桌排第几，金融业看利率，资源业看全桌有多少家，医药业看专利。',
  skill: '公司的「持有时」技能每年结算时多给或少给的现金。没生效的技能不算。',
  interest:
    '财年结算第 4 步付的债务利息。公司上每个债务标记付一次，公司风险越高、利率越高，付得越多。',
  orders: '外购费。自己的公司每向别人的供货商下一个订单，财年结算第 1 步付一次。',
  supply: '别的玩家每向这位玩家的公司下一个订单，财年结算第 1 步付给他一次。',
  tile: `你翻定的理念每年给的现金：被动派一整年没做经营多得 ${P.PAS_CASH}，分红派多得 ${P.DVD_CASH}。`,
};

/** How a part's figure is written: the cash flow plain, every change to it with its sign. */
export function incomeFigure(part: IncomePart): string {
  return part.kind === 'cashFlow' ? plain(part.amount) : signed(part.amount);
}

function debtLine(game: GameView, playerIndex: number, line: IncomeLine): string {
  const seat = game.players[playerIndex];
  const holding = seat.holdings.find(held => held.cardId === line.cardId);
  if (!holding) return '';
  const each = interestPerMarker(game, seat, holding);
  const { name } = companyOf(holding.cardId);
  return `${name}：${holding.debt} 个债务标记，每个付 ${each}，${signed(line.amount)}`;
}

/** What stands for the player alone, not for one company. */
function ownLine(part: IncomePart, line: IncomeLine): string {
  if (part.kind === 'interest') return `理念和技能替他少付 ${part.lines.at(-1)?.amount}`;
  // Of the two lines a philosophy can give, 分红派 is the one of its own amount.
  return line.amount === P.DVD_CASH
    ? `分红 ${signed(line.amount)}`
    : `今年还没有做「经营」，${signed(line.amount)}`;
}

function lineText(
  game: GameView,
  playerIndex: number,
  part: IncomePart,
  line: IncomeLine
): string {
  if (line.cardId === null) return ownLine(part, line);
  if (part.kind === 'interest') return debtLine(game, playerIndex, line);
  const amount = part.kind === 'cashFlow' ? plain(line.amount) : signed(line.amount);
  return `${companyOf(line.cardId).name} ${amount}`;
}

/** One part of a player's yearly income: where its figure comes from, company by company. */
export function incomeAbout(
  game: GameView,
  playerIndex: number,
  part: IncomePart
): About {
  const lines = part.lines.map(line => lineText(game, playerIndex, part, line));
  const sum = lines.length > 1 ? [`合计 ${incomeFigure(part)}`] : [];
  return {
    title: `${INCOME_LABEL[part.kind]} ${incomeFigure(part)}`,
    kind: `${game.players[playerIndex].name} 每年收入里的一项`,
    explain: [EXPLAIN[part.kind]],
    state: lines.length > 0 ? [...lines, ...sum] : ['现在没有公司。'],
  };
}

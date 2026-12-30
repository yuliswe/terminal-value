import { P } from '#src/v3/data/params';
import type { Stage } from '#src/v3/types';

/** What one figure on a card or beside a player means, in a sentence or two. */
/** What 被动派's dearer driver cards take in. */
export const PASSIVE_SCOPE =
  '被动派打的每张驱动牌都多付 2：经营时打的，收购时打的「流动性折价」，出售时打的「控制权溢价」，还有「恶意收购」。费用 0 的牌付 2。弃掉「恶意收购」换抽 1 张不算打出，不用付。';

/** What a link is, on the popup of a flagship and in the rules. */
export const LINK_RULE =
  '联动不是技能，不用配齐需要，一直生效。一家公司最多吃一份联动，龙头自己不吃联动。';

export const FLAGSHIP_BUY =
  '公开市场上的龙头只能在收购时当场买：付它的价格，直接放到面前。别人可以加价抢，见「当场买和加价」。';

export const FIGURES = {
  cashFlow: '这家公司每年财年结算给主人的现金。是负数的话，主人每年要付给它这么多。',
  strip:
    '行业倍数停在哪一格，这家公司就按哪一格的价格买入。小字是倍数，大字是那时的价格，深色的是现在。',
  buy: '从手牌收购这家公司时要付的钱。',
  terminal: `按现在的样子，终局时这家公司给主人这么多分。一般等于 当前现金流 ×（${P.TB} − 风险）。`,
  risk: '风险越高，同样的现金流终局越不值钱，在它上面借债的利息也越贵。',
  liquidation: '清算这家公司能拿到的现金。它和行业倍数无关，清算也不会让倍数变动。',
  priceBase: '给这家公司定价的基础数，相当于市盈率里的「盈利」。买入价 = 定价基数 × 行业倍数。',
  growth:
    '这家公司的成长路线。付一次再投资走一格，现金流就加上那一格上面的数，变成下面的数。',
  reinvest: '让这家公司往前走一格要付的钱。每年财年结算时可以付一次，也可以不付。',
  driverCost: '打出这张牌时要付的现金。',
  multiple:
    '市场现在给这个行业的公司定多高的价。买入价和售价都按它算，它不影响公司的现金流和终值。',
  score: '按桌上现在的样子马上算分，这位玩家会得这么多。',
} as const;

/** What one marker on a company means. */
export const MARKER_ABOUT = {
  efficiency: '公司经营得更省。每个标记让它的现金流 +2，也算进终值。',
  impairment: '公司的资产不如从前值钱。每个标记让它的现金流 −2，也会拉低终值。',
  debt: `在这家公司上借的钱。每个标记每年要付利息，终局 −${P.DEBT} 分；公司离场时，先从到手的钱里还。`,
  dilution: `增发换来了现金，也把公司的一部分让给了别人。每个标记让终值倍数 −${P.DIL_TM}。`,
  pill: `主人拒绝恶意收购时放下的标记。每个让终值倍数 −${P.DIL_TM}。只要还有，谁都不能再恶意收购它，主人也不能出售它。`,
  patent: `专利还没有到期。只要有标记，每年结算多给 ${P.PAT} 现金。标记一般每年拿掉 1 个。`,
  moat: '别人很难抢走它的生意。宏观牌不会再给这家公司放减值标记。',
  restructured: '这家公司不再衰退：年末不再放减值标记，终局按现金流算终值，不再按清算价值。',
  order: '别的玩家缺这家公司提供的要素，向它外购。每年财年结算时，对方付外购费给它的主人。',
  freeReinvest: '今年财年结算时，它的第一次再投资不用付钱。',
  skillUsed: '经营时发动的技能，每家公司每年只能用一次，明年可以再用。',
  onceUsed: '这个技能整局只能用一次，已经用过。',
} as const;

export const STAGE_ABOUT: Record<Stage, string> = {
  S: '长期项目。买来就亏，配齐要素才能升级，不供货，借不到债。养成后现金流全场最高。',
  G: '市场追捧的故事。能溢价卖出，增发拿得多，买得贵，借不到债。',
  M: '组合的底座。能撑债务，供货最多，不会增长，会被恶意收购。',
  D: '一件工具。便宜，没有锁定期，清算和离场时有大效果。每年放 1 个减值标记，会被恶意收购，重组之后翻身。',
};

/** What a year's risk appetite does, when it is not the ordinary one. */
export const APPETITE_ABOUT: Record<string, string | undefined> = {
  '1': '追捧：今年初创期公司付一次再投资走两格。',
  '-1': '避险：今年财年结算时，初创期公司不能再投资。经营里的加速仍然可以用。',
};

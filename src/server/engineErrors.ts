import { GameError } from '#src/server/errors';

const FALLBACK = '这一步现在不能做';

/**
 * The engine speaks to developers in English. These are the refusals a player can run
 * into, by a piece of the message: company names can come first, so a prefix is not enough.
 */
const MESSAGES: [piece: string, shown: string][] = [
  ['Not your turn', '还没轮到你'],
  ['That decision is not yours', '现在不是你来决定'],
  ['The game is over', '这一局已经结束'],
  ['The game is waiting for a decision', '要先等一位玩家做完决定'],
  ['The game is not waiting for', '这个决定已经做完了'],
  ['Nothing to take back', '没有可以撤回的步骤'],
  ['Take an action, or pass', '先做一个行动或者空过，才能结束回合'],
  ['You have already taken your action', '这个回合的行动已经做过了'],
  ['You have already acted', '这个回合已经做过事了，不能再空过'],
  ['You have already used', '这个行动今年已经用过了'],
  ['No report can be opened in the last action', '终局触发后的最后一个行动里不能起手'],
  ['That card is not in your hand', '这张牌不在你手里'],
  ['A stake is 4, 8 or 12', '只能押 4、8 或 12 现金'],
  ['A report of that direction', '今年已经有人在这个方向上起手了'],
  ['at the end of its track', '这个行业的倍数已经到头，不能再朝这个方向起手'],
  ['An offer is more than', '出价要高于公布价，也不能超过上限'],
  ['That player made no offer', '这位玩家没有出价'],
  ['No reorganization in the last action', '终局触发后的最后一个行动里不能破产重组'],
  ['You still have companies', '面前还有公司，不能破产重组'],
  ['You have no action disc left', '今年的圆片已经放完了'],
  ['You can still afford a company', '还有买得起的公司，不能破产重组'],
  ['Not one of the cards turned up', '只能买翻出来的公司'],
  ['Not enough cash', '现金不够'],
  ['Repaying a marker takes', '现金不够：还 1 个债务标记要 20 现金'],
  ['You have no room for another company', '公司位已经满了'],
  ['Your philosophy does not allow buying', '你的理念不允许现在收购这家公司'],
  ['Your philosophy only lets you liquidate', '长线派不能出售，只能清算'],
  ['A bid is at least', '出价至少 10 现金'],
  ['A later bid has to be higher', '出价至少要比前面的人高 5'],
  ['You cannot pay that bid', '你付不起这个出价'],
  ['You cannot match that bid', '现金不够跟价'],
  ['The offer is below the minimum', '报价低于最低报价'],
  ['A poison pill protects', '这家公司有毒丸保护'],
  ['is not below its baseline', '它的行业倍数没有低于基准，不能恶意收购'],
  ['You do not hold that driver card', '手里没有要打的驱动牌'],
  ['not played in an operate action', '这张驱动牌不在经营里打'],
  ['Only mature and declining companies', '只能恶意收购成熟期和衰退期的公司'],
  ['held it through a settlement', '对方还没有持有它满一次财年结算'],
  ['was bought this year and is locked', '今年新买的公司还在锁定期'],
  ['under a poison pill can only', '上面有毒丸标记，不能出售，只能清算'],
  ['with a sale base of 0', '售价基数是 0，只能清算'],
  ['multiple cannot be read any higher', '行业倍数已经最高，用不了控制权溢价'],
  ['You cannot issue debt', '现在不能发债'],
  ['cannot carry another debt marker', '这家公司放不下更多债务标记'],
  ['You cannot issue equity', '这家公司现在不能增发'],
  ['One issue of debt or equity', '一次融资只能发债或增发一次'],
  ['No debt marker on that company', '这家公司没有债务标记'],
  ['active skills an operate action', '这次经营能发动的主动技能已经用完'],
  ['driver cards an operate action', '这次经营能打的驱动牌已经打完'],
  ['One acceleration', '一次经营只能加速一次'],
  ['New management is for a mature', '管理层更换只能用在成熟期或衰退期的公司上'],
  ['New management is for a company at risk', '管理层更换只能用在风险不低于 2 的公司上'],
  ['Its needs are not all supplied', '需要没有配齐，技能不生效'],
  ['That skill has been used this year', '这个技能今年已经用过'],
  ['That skill works once a game', '这个技能整局只能用一次'],
  ['cannot grow', '这家公司现在走不了下一格'],
  ['cannot be reinvested in now', '这家公司现在不能再投资'],
  ['already has an order', '这家供货公司已经接了别人的订单'],
  ['That need is already supplied', '这个需要已经配齐了'],
  ['That milestone is not on the table', '这张里程碑已经不在桌上了'],
  ['You do not meet every condition', '你还不满足这张里程碑的全部条件'],
  ['No card in that market slot', '公开市场的这个位置没有牌'],
  ['Buy a founder company you can afford', '必须买一家买得起的创始公司'],
  ['Keep exactly', '留牌的张数不对'],
  ['Discard exactly', '弃牌的张数不对'],
];

/** What to tell the player when the engine refuses a move. */
export function engineMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  return MESSAGES.find(([piece]) => message.includes(piece))?.[1] ?? FALLBACK;
}

/** Runs an engine call and turns a refusal into one the player can read. */
export function refusing<T>(run: () => T): T {
  try {
    return run();
  } catch (error) {
    throw new GameError(engineMessage(error));
  }
}

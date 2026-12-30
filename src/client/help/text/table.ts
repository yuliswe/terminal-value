import type { HelpTopic, TableTopic } from '#src/client/help/types';
import { DRIVER_CARDS, REPORT_CARDS } from '#src/v3/cards';
import { COMPANIES } from '#src/v3/data/companies';
import { MACROS } from '#src/v3/data/macros';
import { MILESTONES } from '#src/v3/data/milestones';
import { INDUSTRY_NAME, TRAITS } from '#src/v3/data/names';
import { P } from '#src/v3/data/params';
import { TILES } from '#src/v3/data/tiles';
import { INDUSTRIES } from '#src/v3/rules';

const TRAIT_LINES = INDUSTRIES.map(
  industry =>
    `${INDUSTRY_NAME[industry]} · ${TRAITS[industry].name}：${TRAITS[industry].text}`
);

const MILESTONE_LINES = MILESTONES.map(spec => `「${spec.name}」${spec.text}`);

const TILE_LINES = TILES.map(
  tile =>
    `${tile.name}。${tile.sides.map(side => `${side.name}：${side.gain}放弃：${side.cost}`).join('')}`
);

export const TABLE: Record<TableTopic, HelpTopic> = {
  multiple: {
    title: '行业倍数与基准',
    english: 'Relative valuation, multiples',
    body: [
      `每个行业有一个倍数，停在 ×${P.MMIN}、×5、×7、×9、×11、×${P.MMAX} 六格之一，相当于这个行业的市盈率。走一格就是 ${P.MSTEP} 个倍数。`,
      '深色的格子是现在的倍数，虚线框的格子是基准。两个在同一格时，深色格子带虚线边。点行业名看这个行业的特性。',
      '它决定买入价、售价、恶意收购的最低报价和增发能拿多少钱。它不影响公司的现金流，也不影响终值。',
      '倍数低于基准的行业融资变难：再投资每格多付 2，增发拿不到售价基数那一份。',
      '什么会让它动：年初的宏观牌；有人收购 +1 格，出售给银行 −1 格，卖给玩家和清算不动；扣着的研究报告上每押满 12 走 1 格，翻开是真的再走 2 格，是假的走回去；年末公开市场弃掉的每张公司牌 +1 格；少数技能和收购时效果；每年结算向基准回 1 格。',
      `基准开局时科技和医药是 ×${P.BASE.T}，其余是 ×${P.BASE.C}。宏观牌可以永久移动它，范围是 ×${P.BMIN} 到 ×${P.BMAX}。`,
      '终局触发时桌上扣着的报告立刻翻开结清，之后倍数不再变动。',
    ],
    related: ['price', 'macro', 'reinvest', 'finance'],
  },
  trait: {
    title: '行业特性',
    body: [
      '每个行业有一条自己的规则，在财年结算收现金流时生效。它给的加减只改变当年收到的现金，不进终值。品牌沉淀放的是效率标记，所以进终值。',
      ...TRAIT_LINES,
      '当前现金流正好是 0 的公司不参与算钱的特性：不计入家数，不拿加成，也不算最低的那家。',
    ],
    related: ['industry', 'patent', 'rate', 'settlement'],
  },
  macro: {
    title: '宏观牌',
    english: 'Macro environment',
    body: [
      `一共 ${MACROS.length} 张，每年年初翻一张，马上执行。事先看不到。`,
      '「今年」：翻开时立即改变行业倍数，其余部分只管今年。写着现金流和利息的，在今年的财年结算里算。',
      '「从此」：永久效果，留到游戏结束。多数是把一个行业的基准移 1 格；有的放减值标记或拿掉专利标记，只影响翻牌时已经在玩家面前的公司。',
      '每张牌还印着今年的风险偏好。',
    ],
    related: ['appetite', 'rate', 'multiple', 'settlement'],
  },
  appetite: {
    title: '风险偏好',
    english: 'Risk appetite',
    body: [
      '印在宏观牌上，只管今年，只影响初创期公司。',
      '追捧：你每家初创期公司付一次再投资走两格。第二格走不了就不走。',
      '避险：初创期公司在财年结算时不能再投资，只能照样亏着。「经营」里的加速仍然可以用。',
      '正常：没有影响。',
    ],
    related: ['macro', 'reinvest', 'accelerate'],
  },
  rate: {
    title: '利率环境',
    english: 'Interest rate',
    body: [
      '三档：正常、高利率（每个债务标记每年多付 1）、低利率（每年少付 1）。',
      '翻出「加息」进入高利率，翻出「降息」进入低利率，新的一张盖掉旧的。',
      '金融业的行业特性看它：高利率时每家金融业公司多给 2，低利率时少给 2。',
    ],
    related: ['debt', 'trait', 'macro'],
  },
  market: {
    title: '公开市场',
    body: [
      `摆在桌上的「人数 + ${P.MKT_ADD}」张公司牌，所有人都看得到。做「调研」时可以拿，别人可以竞购。`,
      `每年年末弃掉最左边 ${P.ROT} 张（2 人局 ${P.ROT2} 张），每张让它的行业倍数 +1 格，其余左移，在右边补满。`,
      `调研：从这里拿 1 张公司牌，再抽 1 张驱动牌。竞购：其他玩家依次出价，最低 ${P.BID_MIN}，后出的要更高；拿牌的人可以付同样的钱把牌留下，也可以收下这笔钱放手。`,
      '牌上的「收购价」是你现在买它要付的价格，点开看它怎么算。切换到别的玩家时，它换成那位玩家的价格，写作「他的收购价」。',
    ],
    related: ['research', 'bid', 'supply', 'multiple'],
  },
  deck: {
    title: '牌库与弃牌堆',
    body: [
      `公司牌 ${COMPANIES.length} 张单独一叠，只用来补公开市场。驱动牌 ${DRIVER_CARDS.length - REPORT_CARDS.length} 张，加上 ${REPORT_CARDS.length} 张研究报告里随机的 ${P.REPORTS} 张，是抽牌用的牌库。`,
      '哪一叠抽完了，就把它的弃牌洗匀接着用。两边都空了就不再抽。',
    ],
    related: ['research', 'market', 'driver'],
  },
  milestone: {
    title: '里程碑',
    body: [
      `一共 ${MILESTONES.length} 张，每张 ${P.MSR_PTS} 分，只有一个人能拿。同时只亮出几张：2 人 ${P.MSR_ROW[2]} 张，3 人 ${P.MSR_ROW[3]} 张，4 人 ${P.MSR_ROW[4]} 张。`,
      '在自己的回合结束时，满足一张亮着的里程碑的全部条件，就可以拿走它。每回合最多拿 1 张，也可以不拿。拿走之后立刻翻一张新的补上。',
      '每年结算的最后，亮得最久的那张没人拿的换成新的。',
      '拿到手的不会再失去，之后不再满足条件也一样。',
      ...MILESTONE_LINES,
    ],
    related: ['endgame', 'exits', 'scoring'],
  },
  philosophy: {
    title: '投资理念',
    english: 'Investment philosophy',
    body: [
      `理念板块一共 ${TILES.length} 块，每块两面。开局每人随机拿 3 块。第 1、3、5 年的财年结算时，每人翻定自己的一块，选一面。`,
      '翻定之后永久有效，另一面永久放弃。翻定之前，两面的加成和放弃都不生效。',
      '放弃只管新的动作：已经持有的公司可以继续持有。翻定后永久不能收购的手牌会自动弃掉。',
      ...TILE_LINES,
    ],
    related: ['settlement', 'scoring', 'holdings'],
  },
  cash: {
    title: '现金',
    english: 'Time value of money',
    body: [
      '现金用来收购、竞购、再投资、付驱动牌费用和利息。终局时 1 比 1 算分。',
      `存款利息：每年财年结算第 1 步，手里每满 ${P.DEP} 现金得 1。早到手的钱更值钱，这就是货币的时间价值。「通货膨胀」那一年没有。`,
      `开局每人 ${P.START_CASH} 现金。`,
    ],
    related: ['settlement', 'finance', 'scoring', 'default'],
  },
  hand: {
    title: '手牌',
    body: [
      '你手里的公司牌和驱动牌，只有你自己看得到。别人只能看到你有几张。',
      `年末超过 ${P.HAND} 张的要弃到 ${P.HAND} 张，年中不限。分红派的上限少 2 张。`,
      '手牌不能主动弃掉，玩家之间也不能交换。只有「恶意收购」例外：自己的回合可以弃掉它，抽 1 张驱动牌。',
      '起手发报告时可以把任何一张手牌扣到桌上，翻开是假牌就回到手里。破产重组会弃掉全部手牌。',
    ],
    related: ['research', 'acquire', 'driver'],
  },
  holdings: {
    title: '公司与持仓上限',
    body: [
      `每人最多持有 ${P.HOLD} 家公司。集中派是 ${P.HOLD - 1} 家，分散派是 ${P.HOLD + 1} 家。`,
      '满仓之后不能再收购，除非先退出一家。满仓时退出可以立即换仓。',
      '点上面的玩家名，或者玩家栏里的玩家，牌桌就换成那位玩家的公司。别人的手牌不公开。',
      '公司名下面一行是放在它上面的标记。蓝色的是好处，红色的是代价：',
      `效率：每个让现金流 +2。减值：每个让现金流 −2。债务：每年付利息，终局每个 −${P.DEBT} 分。`,
      `稀释：每个让终值倍数 −${P.DIL_TM}，增发和毒丸放的合在一起数。上面有毒丸的公司不能出售。`,
      `护城河：宏观牌不会给它放减值。已重组：不再衰退，终局按现金流算。专利：只要还有，每年结算多给 ${P.PAT} 现金。`,
      '写着别的玩家名字的「订单」：那位玩家在向这家公司外购。',
    ],
    related: [
      'swap',
      'acquire',
      'philosophy',
      'efficiency',
      'impairment',
      'debt',
      'dilution',
      'pill',
      'patent',
      'moat',
      'restructured',
      'lockup',
      'age',
    ],
  },
  exits: {
    title: '退出次数',
    body: [
      '主动出售或清算公司的次数。「成功退出」和「交易高手」两张里程碑数的就是它。',
      '违约时被迫清算和被恶意收购都不算。',
    ],
    related: ['exit', 'milestone'],
  },
};

import {
  ACTIONS_PER_YEAR,
  BASELINE,
  DEBT_CASH,
  DEBT_PENALTY,
  DEPOSIT_STEP,
  DILUTION_PENALTY,
  EQUITY_CASH,
  EQUITY_PHILOSOPHY_BONUS,
  GROWTH_REINVEST_LIMIT,
  HAND_LIMIT,
  MARKET_ROTATION,
  MARKET_SIZE,
  MAX_DRIVERS_PER_OPERATE,
  MAX_HOLDINGS,
  MAX_YEARS,
  MILESTONE_POINTS,
  MILESTONES_IN_PLAY,
  MILESTONES_TO_END,
  MULTIPLE_MAX,
  MULTIPLE_MIN,
  PHILOSOPHY_YEARS,
  REINVEST_LIMIT,
  RISK_MAX,
  TERMINAL_BASE,
  VALUE_DISCOUNT_DECLINE,
  VALUE_DISCOUNT_MATURE,
} from '#src/game/constants';
import { ALL_CARD_IDS, isCompany } from '#src/game/cards';
import { COMPANIES } from '#src/game/data/companies';
import { SKILLS } from '#src/game/data/skills';
import { SETTLEMENT_STEPS } from '#src/game/data/settlementSteps';

export type HelpTopicId =
  | 'overview'
  | 'turn'
  | 'research'
  | 'acquire'
  | 'operate'
  | 'finance'
  | 'exit'
  | 'swap'
  | 'confirm'
  | 'industry'
  | 'stage'
  | 'cashFlow'
  | 'price'
  | 'priceBase'
  | 'risk'
  | 'growth'
  | 'reinvest'
  | 'liquidation'
  | 'skill'
  | 'efficiency'
  | 'impairment'
  | 'moat'
  | 'restructured'
  | 'lockup'
  | 'driver'
  | 'driverCost'
  | 'year'
  | 'deck'
  | 'multiple'
  | 'macro'
  | 'market'
  | 'milestone'
  | 'scoreTrack'
  | 'endgame'
  | 'cash'
  | 'debt'
  | 'dilution'
  | 'exits'
  | 'hand'
  | 'philosophy'
  | 'startPlayer'
  | 'settlement'
  | 'default'
  | 'scoring';

export type HelpTopic = {
  title: string;
  english?: string;
  body: string[];
  related?: HelpTopicId[];
};

const TERMINAL_MIN = TERMINAL_BASE - RISK_MAX;
const PHILOSOPHY_YEAR_LIST = PHILOSOPHY_YEARS.join('、');
const MILESTONE_POINT_LIST = MILESTONE_POINTS.join('、');
const COMPANY_COUNT = COMPANIES.length;
const DRIVER_COUNT = ALL_CARD_IDS.filter(cardId => !isCompany(cardId)).length;
const SKILL_COUNT = Object.keys(SKILLS).length;

const SETTLEMENT_LINES = SETTLEMENT_STEPS.map(
  (step, index) => `第 ${index + 1} 步 · ${step.name}：${step.text}`
);

export const HELP: Record<HelpTopicId, HelpTopic> = {
  overview: {
    title: '怎么玩',
    body: [
      `你是一位投资人。在最多 ${MAX_YEARS} 年里买公司、经营、融资、退出，终局时分数最高的人获胜。`,
      `每年每人轮流做 ${ACTIONS_PER_YEAR} 个行动。行动有五种：调研、收购、经营、融资、退出，每种每年只能用一次。所有人做完后进行财年结算：公司把现金流交给你，你付债务利息。`,
      '算分按 DCF 的顺序：手里的现金，加上每家公司的终值，减去债务和稀释，再加里程碑分。',
      `有人放下第 ${MILESTONES_TO_END} 个里程碑标记就触发终局；一直没人触发，就打满 ${MAX_YEARS} 年。`,
      '界面上带虚线的词、牌上的数字和标签都可以点开，看它在游戏里的意思。',
    ],
    related: ['turn', 'settlement', 'scoring', 'endgame'],
  },
  turn: {
    title: '行动与回合',
    body: [
      '轮到你时，把 1 个圆片放到五个行动之一上，并执行那个行动。做完后点「确认，结束回合」，轮到下一位。',
      `每年每人做 ${ACTIONS_PER_YEAR} 个行动，五个行动每年各只能用一次，所以每年都要放弃其中两个。玩家面板上的五个小标签显示今年哪些已经用过。`,
      '可以空过：把圆片放在某个行动上，但什么都不做。',
      '行动是轮流做的。所有人各做 1 个，这样轮三圈，然后进行财年结算。下一年换下一位玩家先开始。',
    ],
    related: [
      'research',
      'acquire',
      'operate',
      'finance',
      'exit',
      'confirm',
      'settlement',
    ],
  },
  research: {
    title: '调研',
    english: 'Research',
    body: [
      '拿牌的行动，二选一。',
      '一是从公开市场拿走 1 张，再从牌库抽 1 张。公开市场的空位马上补一张新牌。',
      '二是从牌库抽 3 张，留 2 张，弃 1 张。',
      `拿到的牌进手牌，别人看不到。年末手牌超过 ${HAND_LIMIT} 张要弃到 ${HAND_LIMIT} 张。`,
      '你看到新牌之后，这次调研不能撤销。',
    ],
    related: ['market', 'hand', 'turn'],
  },
  acquire: {
    title: '收购',
    english: 'Acquisition',
    body: [
      '打出手牌里的 1 家公司，付它的价格，公司就放到你面前。',
      '价格读牌上的价格条：当前行业倍数对应的那一格。理念板块给的折价直接从这个数里减，最低付 1。',
      '买完之后，这个行业的倍数 +1。你买得越多，同行业的下一家越贵。',
      `每人最多持有 ${MAX_HOLDINGS} 家公司。`,
      '今年新买的公司不能出售也不能清算，要等过了今年的财年结算。它今年年末照常给你现金流。',
    ],
    related: ['price', 'multiple', 'lockup', 'philosophy', 'swap'],
  },
  operate: {
    title: '经营',
    english: 'Operations',
    body: [
      `改善已有公司的行动。可以打出至多 ${MAX_DRIVERS_PER_OPERATE} 张驱动牌，并且给公司再投资，顺序随意。`,
      `再投资：每放 1 个增长标记，付这家公司的再投资成本，现金流 +1。每家公司每次行动最多放 ${REINVEST_LIMIT} 个，总数不超过它的增长潜力。一次行动可以给多家公司放。`,
      '少数公司技能也在经营时使用，比如「管理层更换」和「困境反转」。',
    ],
    related: ['driver', 'reinvest', 'growth', 'efficiency'],
  },
  finance: {
    title: '融资',
    english: 'Financing',
    body: [
      '拿现金的行动。发债和增发二选一，同时可以还债。',
      `发债：得 ${DEBT_CASH} 现金，拿 1 个债务标记。债务标记每年付 1 利息，终局每个 −${DEBT_PENALTY} 分。能拿几个有上限。`,
      `增发：得 ${EQUITY_CASH} 现金，拿 1 个稀释标记。稀释标记不付利息，但拿了就基本去不掉，终局每个 −${DILUTION_PENALTY} 分。`,
      `还债：每付 ${DEBT_CASH} 现金，弃掉 1 个债务标记。`,
    ],
    related: ['debt', 'dilution', 'cash', 'philosophy'],
  },
  exit: {
    title: '退出',
    english: 'Exit',
    body: [
      '把一家公司换成现金，出售或清算二选一。',
      '出售：售价 = 基数 × 行业倍数。基数是定价基数加上公司上的增长标记和效率标记数，再减去减值标记数。出售后这个行业的倍数 −1。基数是 0 的公司不能出售，只能清算。',
      '清算：得到牌上印的清算价值，行业倍数不变。',
      '今年新买的公司不能退出。',
      '每次主动出售或清算都记 1 次退出，「成功退出」和「交易高手」两块里程碑数的就是它。',
    ],
    related: [
      'priceBase',
      'liquidation',
      'multiple',
      'lockup',
      'swap',
      'exits',
    ],
  },
  swap: {
    title: '换仓',
    body: [
      `做「退出」行动时，如果你正好有 ${MAX_HOLDINGS} 家公司，卖掉或清算一家之后，可以立即从手牌收购一家。`,
      '价格照付，行业倍数照常 +1，新公司今年照常不能退出。这次收购不占用「收购」行动。',
      '市场定价派不受满仓的限制：任何时候退出后都可以立即收购一家。',
    ],
    related: ['exit', 'acquire', 'philosophy'],
  },
  confirm: {
    title: '确认与撤销',
    body: [
      '每个回合做完行动后要点「确认，结束回合」，才轮到下一位。',
      '确认之前可以点「撤销，重新来」，回到这个回合开始的时候，重新选行动。',
      '有一个例外：你看到新牌之后，不能撤回到抽牌之前。所以调研和「尽职调查」抽到的牌退不回去。',
      '确认之后就不能再撤销。',
    ],
    related: ['turn', 'milestone'],
  },
  industry: {
    title: '行业',
    english: 'Industry',
    body: [
      '每家公司属于科技、消费、金融、资源四个行业之一，用牌头的颜色区分。',
      '行业决定这家公司跟哪个行业倍数走：买它和卖它的价格都按那个倍数读。',
      '宏观牌往往只影响某一个行业。有些里程碑也看行业，比如「行业龙头」和「分散投资」。',
    ],
    related: ['multiple', 'price', 'macro'],
  },
  stage: {
    title: '生命周期阶段',
    english: 'Life cycle',
    body: [
      '每家公司处在初创、成长、成熟、衰退四个阶段之一。阶段整局不变，初创公司放满增长标记后仍算初创期。',
      '初创期：现金流是 0 或负数，风险高，但增长潜力最大。买得早才来得及长大。',
      '成长期：现金流小，增长潜力中等，放满后风险下降。',
      '成熟期：现金流稳定，风险低，几乎没有增长空间。',
      '衰退期：现金流高，但每年财年结算放 1 个减值标记，现金流 −1。定价基数远低于现金流，所以很便宜。',
      '只有成熟期和衰退期的公司能支撑债务：你有几家，就能拿几个债务标记。',
    ],
    related: ['growth', 'impairment', 'debt', 'philosophy'],
  },
  cashFlow: {
    title: '现金流',
    english: 'Free cash flow',
    body: [
      '牌名右边圆圈里的数字。每年财年结算时，这家公司交给你这么多现金。负数表示你要付钱给它。',
      '当前现金流 = 牌面现金流 + 增长标记数 + 效率标记数 − 减值标记数。圆圈里显示的是算好之后的数。',
      '终局算分时，每家公司的得分是当前现金流 × 倍数，所以现金流越高，公司越值钱。现金流是 0 或负数的公司，终局记 0 分。',
      '衰退期公司的现金流最低降到 0，不会变成负数。',
    ],
    related: ['growth', 'efficiency', 'impairment', 'risk', 'settlement'],
  },
  price: {
    title: '买入价（价格条）',
    english: 'Price',
    body: [
      `牌上那一排五个格子。上面的小字是行业倍数 ×${MULTIPLE_MIN} 到 ×${MULTIPLE_MAX}，下面的大字是对应的买入价。深色那一格是现在的价格。`,
      '价格 = 定价基数 × 行业倍数，已经替你算好印在牌上，只读不算。',
      '行业倍数随时在动，所以同一家公司今年和明年的价格可能不一样。价格和公司的风险无关。',
      '理念板块和驱动牌给的折价从读出的数里直接减，所有折价叠加之后最低付 1。',
    ],
    related: ['multiple', 'priceBase', 'acquire', 'philosophy'],
  },
  priceBase: {
    title: '定价基数',
    english: 'Earnings base',
    body: [
      '市场给这家公司定价时用的基础数，相当于市盈率里的「盈利」。买入价 = 定价基数 × 行业倍数。',
      '定价基数通常等于牌面现金流，有两个例外。初创期公司的现金流是 0 或负数，基数定为 1，表示市场按预期而不是按盈利给它定价。衰退期公司的基数远低于现金流，表示市场知道它在萎缩。',
      '出售时：基数 = 定价基数 + 增长标记数 + 效率标记数 − 减值标记数，售价 = 基数 × 行业倍数。所以把公司养大再卖，能卖得更贵。',
      '内在价值派的安全边际和驱动牌「流动性折价」，都是让你少付一份定价基数。',
    ],
    related: ['price', 'exit', 'multiple'],
  },
  risk: {
    title: '风险与终值倍数',
    english: 'Risk, terminal value',
    body: [
      `风险从 0 到 ${RISK_MAX}。终值倍数 = ${TERMINAL_BASE} − 风险：风险 0 是 ${TERMINAL_BASE} 倍，风险 ${RISK_MAX} 是 ${TERMINAL_MIN} 倍。`,
      '终局时，内在价值派的每家公司得 当前现金流 × 终值倍数 分。风险越低，同样的现金流越值钱。这就是 DCF 里折现率的作用。',
      '风险可以改变：增长潜力放满的那一刻风险 −1；驱动牌「优化资本结构」和「护城河」让风险 −1；对手的「做空报告」让风险 +1。',
      '风险只影响终局的终值，不影响买入价和出售价。市场定价派终局不看风险，改用行业倍数。',
    ],
    related: ['scoring', 'growth', 'cashFlow', 'philosophy'],
  },
  growth: {
    title: '增长潜力与增长标记',
    english: 'Growth',
    body: [
      '牌上那排小圆点。有几个圆点，这家公司就最多能放几个增长标记；实心的是已经放了的。',
      '每个增长标记让现金流 +1，出售时基数也 +1。',
      '增长标记主要来自「经营」行动里的再投资：每放 1 个，付一次再投资成本。',
      '长大：圆点全部放满的那一刻，这家公司的风险 −1。每家公司只发生一次。',
      '写着「没有增长潜力」的公司不能放增长标记。',
    ],
    related: ['reinvest', 'operate', 'cashFlow', 'risk'],
  },
  reinvest: {
    title: '再投资成本',
    english: 'Reinvestment, ROIC',
    body: [
      '给这家公司放 1 个增长标记要付的现金。在「经营」行动里做。',
      '成本越低，同样的钱换来的增长越多。这对应书里的资本回报率。',
      `每家公司每次经营最多放 ${REINVEST_LIMIT} 个增长标记，总数不超过它的增长潜力。`,
      `成长派的再投资成本 −1（最低 1），每次最多放 ${GROWTH_REINVEST_LIMIT} 个。有些公司技能也会改变成本。`,
    ],
    related: ['growth', 'operate', 'philosophy'],
  },
  liquidation: {
    title: '清算价值',
    english: 'Liquidation value',
    body: [
      '清算这家公司时拿到的现金。清算是「退出」行动的一种，也是违约时被迫做的事。',
      '清算不看行业倍数，也不会让行业倍数变动。',
      '衰退期公司的清算价值常常不低。现金流掉到 0 的公司不能出售，只能清算。',
    ],
    related: ['exit', 'default'],
  },
  skill: {
    title: '公司技能',
    body: [
      `${COMPANY_COUNT} 家公司里有 ${SKILL_COUNT} 家各带一个技能，印在牌面下方的灰框里。${SKILL_COUNT} 个技能互不重复，每个对应一个估值术语。`,
      '技能只对这一家公司生效，你拥有它的时候才有效。',
      '技能里说的「长大」，指这家公司的增长潜力放满的那一刻。',
    ],
    related: ['growth', 'operate'],
  },
  efficiency: {
    title: '效率标记',
    english: 'Efficiency',
    body: [
      '每个效率标记让这家公司的现金流 +1，出售时基数也 +1。',
      '效率标记来自驱动牌（比如「提升利润率」「规模效应」「协同效应」）、利好的宏观牌和几个公司技能。',
      '它不占增长潜力的格子，可以有多个，也不计入「成长引擎」里程碑。',
    ],
    related: ['cashFlow', 'driver', 'macro'],
  },
  impairment: {
    title: '减值标记',
    english: 'Impairment',
    body: [
      '每个减值标记让这家公司的现金流 −1，出售时基数也 −1。',
      '衰退：每年财年结算第 7 步，每家衰退期公司放 1 个减值标记。现金流已经是 0 的不再放，已重组的也不放。',
      '利空的结构性宏观牌也会给某个行业的公司放减值标记，有护城河的公司除外。',
      '减值标记会一直留在公司上，直到被驱动牌移除。',
      '驱动牌「正常化盈利」移除 1 个，「重组」移除全部并让公司不再衰退。',
    ],
    related: ['cashFlow', 'stage', 'restructured', 'moat'],
  },
  moat: {
    title: '护城河',
    english: 'Moat',
    body: [
      '有护城河的公司不受对手「做空报告」影响，「行业利空」的宏观牌也不会给它放减值标记。',
      '护城河来自驱动牌「护城河」（同时风险 −1），或者公司自带的技能。',
    ],
    related: ['risk', 'impairment', 'driver'],
  },
  restructured: {
    title: '已重组',
    english: 'Restructuring',
    body: [
      '已重组的衰退期公司不再衰退：以后每年财年结算不再给它放减值标记。',
      '来自驱动牌「重组」（同时移除所有减值标记），或公司技能「困境反转」。',
    ],
    related: ['impairment', 'stage'],
  },
  lockup: {
    title: '今年新购',
    body: [
      '今年才收购的公司有锁定期：不能出售，也不能清算，要等过了今年的财年结算。',
      '它今年年末照常给你现金流，也可以再投资。',
      '如果终局在今年被触发，这家公司还没经过任何一次结算，所以不算终值，按你为它付出的现金记分：买入价加上今年给它付的再投资成本。这样最后一年买公司既不赚也不亏。',
    ],
    related: ['acquire', 'exit', 'endgame', 'scoring'],
  },
  driver: {
    title: '驱动牌',
    english: 'Value drivers',
    body: [
      '改变公司价值的牌，每张对应一个估值术语。它和公司牌混在同一个牌库里，靠调研拿到。',
      `多数驱动牌在「经营」行动里打出，每次经营最多打 ${MAX_DRIVERS_PER_OPERATE} 张。打出时付牌上的费用，用完进弃牌堆。`,
      '有两张例外：「流动性折价」在收购的同时打出，「控制权溢价」在出售的同时打出。它们不需要做经营行动。',
      '红色牌头的是冲突牌，会影响对手或整个行业。这类牌很少。',
    ],
    related: ['driverCost', 'operate', 'efficiency', 'risk'],
  },
  driverCost: {
    title: '驱动牌的费用',
    body: [
      '金色圆圈里的数字。打出这张牌时要付这么多现金，0 表示免费。',
      '现金不够付费用时，这张牌打不出来。',
    ],
    related: ['driver', 'operate'],
  },
  year: {
    title: '年份',
    body: [
      `一局最多 ${MAX_YEARS} 年。每年每人做 ${ACTIONS_PER_YEAR} 个行动，然后进行财年结算。`,
      '一局大致分成两段。前半是建仓：买公司、放增长标记，把公司位填满。后半是换仓：位置满了，靠卖掉旧的、换进更好或更便宜的公司继续成长。',
      `第 ${PHILOSOPHY_YEAR_LIST} 年的年末，每人翻定一块理念板块。`,
      `第 ${MAX_YEARS} 年结算完如果还没人触发终局，游戏直接结束并算分。`,
    ],
    related: ['turn', 'settlement', 'philosophy', 'endgame'],
  },
  deck: {
    title: '牌库与弃牌堆',
    body: [
      `公司牌和驱动牌混在同一个牌库里，一共 ${COMPANY_COUNT + DRIVER_COUNT} 张：${COMPANY_COUNT} 家公司，${DRIVER_COUNT} 张驱动牌。`,
      '用过的驱动牌、退出的公司、弃掉的手牌都进弃牌堆。牌库抽完时，把弃牌堆洗回来继续抽。',
      '牌库和弃牌堆都空了，就不再抽牌。',
    ],
    related: ['research', 'market'],
  },
  multiple: {
    title: '行业倍数',
    english: 'Relative valuation, multiples',
    body: [
      `每个行业有一个倍数，在 ${MULTIPLE_MIN} 到 ${MULTIPLE_MAX} 之间移动，相当于这个行业的市盈率。倍数高，说明市场正在追捧这个行业：买得贵，卖得也贵。`,
      '深色格是当前倍数，带下划线的是基准。',
      '什么会让它动：有人收购这个行业的公司，+1；有人出售，−1；清算不动。驱动牌「评级上调」+1，「评级下调」−1。',
      `每年财年结算：先向基准回 1 格（均值回归），科技的基准是 ${BASELINE.tech}，其余是 ${BASELINE.consumer}；然后执行今年的宏观牌；最后公开市场弃掉的每张公司牌让它的行业 +1。`,
      '终局触发之后，倍数不再变动。',
    ],
    related: ['price', 'macro', 'market', 'settlement', 'endgame'],
  },
  macro: {
    title: '宏观牌',
    english: 'Macro environment',
    body: [
      '每年翻一张宏观牌，年初就公开，所有人都能提前准备。它在年末财年结算的第 2 步才生效。',
      '它对行业倍数的改变会留下来。',
      '标着「结构性变化」的牌会给某个行业的所有公司放效率标记或减值标记，这些标记是永久的。',
      '其余效果只管今年：比如今年的利息加倍，或者某类公司今年多收、少收现金流。',
    ],
    related: ['multiple', 'settlement', 'efficiency', 'impairment'],
  },
  market: {
    title: '公开市场',
    body: [
      `摆在桌面上的 ${MARKET_SIZE} 张牌，所有人都看得到。`,
      '做「调研」行动时可以拿走其中 1 张，空位马上补一张新牌。',
      `每年年末弃掉最左边的 ${MARKET_ROTATION} 张，其余左移，右边补 ${MARKET_ROTATION} 张。弃掉的每张公司牌让它的行业倍数 +1：这叫市场买盘，代表桌上没有的其他买家把它买走了。`,
      '所以靠左的牌留不了多久，而且不拿它，它的行业也会变贵。',
    ],
    related: ['research', 'multiple'],
  },
  milestone: {
    title: '里程碑',
    body: [
      `每局有 ${MILESTONES_IN_PLAY} 块里程碑。满足上面写的条件，就可以在自己回合结束时放 1 个标记，拿到分数。`,
      `先到先得：每块的位置依次是 ${MILESTONE_POINT_LIST} 分。2 人局只用前两个位置。每位玩家在每块里程碑上最多占一个位置。`,
      '每回合最多放 1 个。放下之后，即使以后不再满足条件，标记和分数也保留。',
      `满足条件时可以不放。你的第 ${MILESTONES_TO_END} 个标记会触发终局，所以有时值得等一等。`,
    ],
    related: ['endgame', 'confirm', 'scoring'],
  },
  scoreTrack: {
    title: '计分轨',
    body: [
      '计分轨显示每位玩家现在的分数：如果游戏此刻结束，按终局的算法会得多少分。棋子越靠右，分数越高。',
      '算法和终局计分表完全一样，按 DCF 的四行：手里的现金，加每家公司的终值，减债务和稀释，加里程碑分。用到的都是桌面上公开的信息。',
      '今年新买的公司按你为它付出的现金算，所以买入的那一刻分数不变；过了财年结算才按终值算。',
      '还没翻定估值之道的玩家先按内在价值派算。市场定价派的公司按当前行业倍数算，所以行业倍数一动，分数跟着动。',
      '点任何一位玩家的棋子或分数，可以看到这个分数是怎么加出来的。',
    ],
    related: ['scoring', 'risk', 'philosophy', 'lockup', 'multiple'],
  },
  endgame: {
    title: '终局',
    body: [
      `某位玩家放下自己的第 ${MILESTONES_TO_END} 个里程碑标记，终局触发。这位玩家不再行动。`,
      '从这一刻起行业倍数不再变动。其他每位玩家再做 1 个行动，五个行动任选，今年已经用过的也可以选。',
      '之后不再进行财年结算，所有人同时算分。',
      `如果一直没人触发，第 ${MAX_YEARS} 年照常做完财年结算，然后直接算分。`,
    ],
    related: ['milestone', 'scoring', 'lockup'],
  },
  cash: {
    title: '现金',
    english: 'Time value of money',
    body: [
      '现金用来收购、再投资、付驱动牌费用和利息。终局时手里的现金 1 比 1 算分。',
      `存款利息：每年财年结算第 3 步，手里每满 ${DEPOSIT_STEP} 现金得 1 利息。所以早到手的钱更值钱，这就是货币的时间价值。`,
      '利息是在收公司现金流之前算的，只看你那一刻手里有多少。',
      '现金、债务和稀释标记、里程碑都是公开的，只有手牌不公开。',
    ],
    related: ['settlement', 'finance', 'scoring'],
  },
  debt: {
    title: '债务标记',
    english: 'Debt',
    body: [
      `在「融资」行动里发债：得 ${DEBT_CASH} 现金，拿 1 个债务标记。`,
      '每个债务标记每年财年结算付 1 利息；宏观牌「加息」那一年付 2。',
      `终局时每个债务标记 −${DEBT_PENALTY} 分。还债：在「融资」行动里每付 ${DEBT_CASH} 现金弃掉 1 个。`,
      '债务上限：你有几家成熟期或衰退期公司，就最多拿几个。面板上「债务 1 / 2」表示已有 1 个、上限 2 个。',
      '杠杆派每年少付 2 点利息，上限 +1；股权派不能发债。',
    ],
    related: ['finance', 'default', 'stage', 'philosophy'],
  },
  dilution: {
    title: '稀释标记',
    english: 'Dilution',
    body: [
      `在「融资」行动里增发：得 ${EQUITY_CASH} 现金，拿 1 个稀释标记。股权派每次多得 ${EQUITY_PHILOSOPHY_BONUS}。`,
      `增发没有上限，也不付利息。但终局时每个稀释标记 −${DILUTION_PENALTY} 分，而且基本去不掉，只有公司技能「回购」可以弃掉。`,
      '杠杆派不能增发。',
    ],
    related: ['finance', 'debt', 'philosophy'],
  },
  exits: {
    title: '退出次数',
    body: [
      '你主动出售或清算公司的次数。每做一次「退出」行动记 1 次。',
      '「成功退出」里程碑要 4 次，「交易高手」要 6 次。',
      '违约时被迫清算不算。',
    ],
    related: ['exit', 'milestone'],
  },
  hand: {
    title: '手牌',
    body: [
      '你手里的公司牌和驱动牌，只有你自己看得到。别人只能看到你有几张。',
      '公司牌要用「收购」行动打出并付钱，才算你的公司。驱动牌多数在「经营」行动里打出。',
      `年末财年结算的最后一步，手牌超过 ${HAND_LIMIT} 张的要弃到 ${HAND_LIMIT} 张。年中不限。`,
    ],
    related: ['research', 'acquire', 'driver'],
  },
  philosophy: {
    title: '投资理念',
    english: 'Investment philosophy',
    body: [
      `第 ${PHILOSOPHY_YEAR_LIST} 年的年末，每人翻定一块理念板块：从两面里选一面。选定后终生有效，另一面永久放弃。三块的先后顺序自己决定。`,
      `融资之道。杠杆派：每年少付 2 点债务利息，债务上限 +1，永久不能增发。股权派：每次增发多得 ${EQUITY_PHILOSOPHY_BONUS} 现金，永久不能发债。`,
      `选股之道。成长派：再投资成本 −1，每家公司每次最多放 ${GROWTH_REINVEST_LIMIT} 个增长标记，永久不能收购衰退期公司。价值派：收购成熟期公司 −${VALUE_DISCOUNT_MATURE}、衰退期公司 −${VALUE_DISCOUNT_DECLINE}，永久不能收购初创期公司。`,
      '估值之道。内在价值派：终局按终值算分（现金流 × 终值倍数），收购时少付一份定价基数。市场定价派：终局按市场价算分（现金流 × 行业倍数），任何时候退出后都可以立即收购一家。',
      '还没翻定的板块，两面的加成和禁令都不生效。禁令只管以后的动作，已经持有的公司可以继续持有。',
    ],
    related: ['debt', 'reinvest', 'risk', 'scoring', 'swap'],
  },
  startPlayer: {
    title: '起始玩家',
    body: [
      '每年由起始玩家先行动，然后按座位顺序轮流。',
      '每年财年结算之后，起始玩家换成下一位。',
      '翻定理念板块时，也从起始玩家开始依次选。',
    ],
    related: ['turn', 'philosophy'],
  },
  settlement: {
    title: '财年结算',
    body: [
      '每年所有人做完行动之后，按固定的九步结算。每年唯一不同的是第 2 步执行的那张宏观牌。',
      ...SETTLEMENT_LINES,
    ],
    related: ['multiple', 'macro', 'cash', 'cashFlow', 'default', 'philosophy'],
  },
  default: {
    title: '违约',
    english: 'Default',
    body: [
      '财年结算时，付完负现金流和利息后现金不够，就是违约。',
      '你必须清算公司，直到付清。清算哪一家由你自己选，今年新买的也可以清算。清算所得超过欠款的部分归你。',
      '全部清算后仍不够，现金记为 0，欠的部分免除，债务标记保留，游戏继续。没有人会出局。',
      '被迫清算不计入退出次数。',
    ],
    related: ['debt', 'liquidation', 'settlement'],
  },
  scoring: {
    title: '算分',
    english: 'DCF',
    body: [
      '计分按 DCF 的顺序排成四行，照着填就是一次完整的估值。',
      '① 预测期现金流：手里的现金。游戏中每年收到的现金流和利息都已经在里面。',
      `② 终值：每家公司得 当前现金流 × 终值倍数（${TERMINAL_BASE} − 风险）。现金流是 0 或负数的公司记 0。市场定价派把这一行换成 现金流 × 行业倍数；这样得到的是价格，不是终值。`,
      `③ 债务和稀释：每个债务标记 −${DEBT_PENALTY}，每个稀释标记 −${DILUTION_PENALTY}。`,
      '④ 里程碑：加上里程碑分，得到总分。平分时现金多的人获胜。',
      '终局那年才收购的公司不算终值，按你为它付出的现金记分。',
    ],
    related: ['risk', 'cashFlow', 'philosophy', 'milestone', 'lockup'],
  },
};

/** The order and grouping of the rules index. */
export const HELP_GROUPS: { title: string; topics: HelpTopicId[] }[] = [
  {
    title: '流程',
    topics: ['overview', 'year', 'turn', 'confirm', 'settlement'],
  },
  {
    title: '五个行动',
    topics: ['research', 'acquire', 'operate', 'finance', 'exit', 'swap'],
  },
  {
    title: '公司牌',
    topics: [
      'industry',
      'stage',
      'cashFlow',
      'price',
      'priceBase',
      'risk',
      'growth',
      'reinvest',
      'liquidation',
      'skill',
    ],
  },
  {
    title: '公司上的标记',
    topics: ['efficiency', 'impairment', 'moat', 'restructured', 'lockup'],
  },
  { title: '驱动牌', topics: ['driver', 'driverCost'] },
  {
    title: '牌桌',
    topics: ['scoreTrack', 'multiple', 'macro', 'market', 'deck', 'milestone'],
  },
  {
    title: '玩家',
    topics: [
      'cash',
      'debt',
      'dilution',
      'exits',
      'hand',
      'philosophy',
      'startPlayer',
    ],
  },
  { title: '结束', topics: ['default', 'endgame', 'scoring'] },
];

import { LINK_RULE, PASSIVE_SCOPE, STAGE_ABOUT } from '#src/client/help/text/things';
import type { CardTopic, HelpTopic } from '#src/client/help/types';
import { DRIVER_CARDS, REPORT_CARDS } from '#src/v3/cards';
import { COMPANIES } from '#src/v3/data/companies';
import { ACQUIRE_EFFECTS } from '#src/v3/data/names';
import { P } from '#src/v3/data/params';

const TERMINAL_LEAST = P.TB - 4;
/** The cards of the company deck; flagships are a pile of their own and have no skill. */
const REGULAR = COMPANIES.filter(card => !card.flagship);
const SUPPLIERS = REGULAR.filter(card => card.provides.length > 0).length;

const ACQUIRE_LINES = Object.values(ACQUIRE_EFFECTS).map(
  effect => `${effect.name}：${effect.text}`
);

export const CARDS: Record<CardTopic, HelpTopic> = {
  industry: {
    title: '行业',
    english: 'Industry',
    body: [
      '每家公司属于科技、医药、消费、制造、金融、资源六个行业之一，用牌头的颜色区分。',
      '行业决定用哪个行业倍数定价，受哪些宏观牌影响，适用哪条行业特性，也大致决定它在产业链上的位置。',
      '资源提供能源和原料；制造提供设备和零部件；科技提供数据和算力；金融提供资金和保障；医药提供研发，只有医药公司需要；消费只需要，不提供。',
    ],
    related: ['multiple', 'trait', 'supply', 'macro'],
  },
  stage: {
    title: '生命周期阶段',
    english: 'Life cycle',
    body: [
      '公司分初创、成长、成熟、衰退四个阶段。初创和成长公司靠再投资升级，升级后按新的阶段算。',
      `初创：${STAGE_ABOUT.S}`,
      `成长：${STAGE_ABOUT.G}`,
      `成熟：${STAGE_ABOUT.M}`,
      `衰退：${STAGE_ABOUT.D}`,
    ],
    related: ['growth', 'impairment', 'debt', 'hostile'],
  },
  unicorn: {
    title: '独角兽',
    english: 'Unicorn',
    body: [
      '每个行业有一张初创牌是独角兽：要走 6 格，需要 2 种要素，养成后现金流 15 到 25。',
      '升级线之前每年净亏 15 到 22。按每年一格养，要六年。',
    ],
    related: ['growth', 'reinvest', 'milestone'],
  },
  flagship: {
    title: '龙头',
    english: 'Flagship',
    body: [
      '每个行业有一张龙头公司。它是成熟期公司：现金流高，没有增长格，也没有「收购时」效果，占一个公司位。',
      '龙头带一个联动：让你其他的同行业公司，或者和它有配套关系的公司，现金流更高或风险更低。牌上写明是哪一种。',
      LINK_RULE,
      '龙头单买不便宜。先铺好能吃到联动的公司，再买龙头才划算。',
      '龙头只能在「收购」时当场买，别人可以加价抢。卖给银行或清算的龙头移出游戏。',
    ],
    related: ['market', 'acquire', 'directBuy', 'cashFlow', 'risk'],
  },
  supply: {
    title: '需要与提供',
    english: 'Supply chain',
    body: [
      '公司之间靠要素连成产业链。要素有 9 种：原料、能源、零部件、设备、算力、数据、资金、保障、研发。',
      `自己配套：你一家公司需要的要素，你另一家公司提供了，这个需要就配齐，而且现金流 +${P.LINK}。这 ${P.LINK} 点也进终值。一家供货公司可以同时给你的好几家公司配套。`,
      '全部需要配齐，这家公司的技能才生效，初创和成长公司也才能走过升级线。没有需要的公司技能一直生效。',
      '还缺的要素可以外购：每年付钱，算配齐，但不加现金流。',
      `${REGULAR.length} 张公司牌里只有 ${SUPPLIERS} 张提供要素，所以供货公司是大家最常争的牌。`,
      '每种资源一个颜色。色带里实心的是它提供的；公司名旁边虚线框的是还缺的需要，浅色底实线框的是已经配齐的需要，自己配套和外购都算。点开看由谁供货。',
      '公开市场和手牌里的公司还没有主人，需要一律画成虚线框。',
    ],
    related: ['order', 'skill', 'growth', 'bid'],
  },
  cashFlow: {
    title: '当前现金流',
    english: 'Free cash flow',
    body: [
      '牌名右边圆圈里的数字。每年财年结算时这家公司交给你这么多现金，负数表示你要付钱给它。',
      `当前现金流 = 牌面现金流 + 已走格子带来的增长 + 效率标记 × 2 − 减值标记 × 2 + 自己配套的需要数 × ${P.LINK} + 龙头的联动。`,
      '成熟期和衰退期的牌最低算 0。',
      '行业特性、宏观牌「今年」一栏和持有时技能给的加减，只改变当年收到的钱，不算进当前现金流，所以不影响售价、终值、里程碑和能放几个债务标记。',
    ],
    related: ['supply', 'efficiency', 'impairment', 'risk', 'settlement'],
  },
  price: {
    title: '价格条',
    english: 'Price',
    body: [
      '牌上那一排六个格子。上面的小字是行业倍数，下面的大字是对应的买入价，深色那一格是现在的价格。',
      '价格 = 定价基数 × 行业倍数。它是价格，不是价值，和公司的风险无关。',
      '理念板块、公司技能和「流动性折价」给的折扣从读出的数里直接减，最多减到一半，向上取整。',
      '「收购价」后面的数是算上你所有折扣之后的价格，点它看每一项减了多少。',
    ],
    related: ['multiple', 'priceBase', 'acquire', 'philosophy'],
  },
  priceBase: {
    title: '定价基数与售价基数',
    english: 'Earnings base',
    body: [
      '定价基数是市场给这家公司定价时用的基础数，相当于市盈率里的「盈利」。买入价 = 定价基数 × 行业倍数。',
      '出售、恶意收购和增发用售价基数。初创牌和成长牌：取定价基数和当前现金流里较高的那个。',
      '成熟牌和衰退牌：定价基数，加上当前现金流比牌面多出或少掉的部分，最低 0。',
      '看的是牌面印的阶段：初创牌养成之后，售价基数仍然按第一种算。',
    ],
    related: ['price', 'exit', 'hostile', 'finance'],
  },
  risk: {
    title: '风险与终值',
    english: 'Risk, terminal value',
    body: [
      `「当前终值」是这家公司按现在的样子，在终局给你的分数。终值 = 当前现金流 ×（${P.TB} − 风险）。风险从 0 到 4，所以终值倍数在 ${TERMINAL_LEAST} 到 ${P.TB} 之间。`,
      '风险越高，同样的现金流越不值钱。这就是 DCF 里折现率的作用。',
      '公司每次升级风险 −1；驱动牌「优化资本结构」和「护城河」让风险 −1；有些技能和龙头的联动也会改风险。',
      `风险还决定债务的利息：每个债务标记每年付 ${P.INT_C} + 风险，再按利率环境加减。`,
      '没有重组的衰退期公司不看风险，终局记它的清算价值。',
    ],
    related: ['scoring', 'cashFlow', 'dilution', 'debt'],
  },
  growth: {
    title: '增长与升级',
    english: 'Growth',
    body: [
      '初创和成长牌上的一排格子。每格上面是走到它时现金流增加多少，下面是走到那里之后的现金流。绿底的是已经走了的。',
      '深色实线框的是升级格。初创牌走完第一组升级为成长期，走完第二组升级为成熟期；成长牌走完整排升级为成熟期。每次升级风险 −1。',
      '需要没有全部配齐时，升级格走不了。',
      '每年财年结算时付一次再投资走一格。不付就停在原地。一家公司一年最多走两格。',
      '初创公司的增长是断崖式的：升级线之前每格只 +1，过了升级线每格多很多。',
    ],
    related: ['reinvest', 'accelerate', 'supply', 'stage', 'appetite'],
  },
  reinvest: {
    title: '再投资',
    english: 'Reinvestment, ROIC',
    body: [
      '走一格要付的钱。财年结算第 3 步，每家还有空格的初创、成长公司可以付一次，也可以不付。',
      `行业倍数低于基准时，这个行业的公司每格多付 ${P.LOW_R}：价格不改变已有的现金流，但改变资本成本。`,
      '理念、技能和「减税」给的减免可以叠加，最低付 1。写明免费的才是 0。',
      '花得越少、现金流涨得越多，资本回报率越高。',
    ],
    related: ['growth', 'accelerate', 'multiple', 'settlement'],
  },
  liquidation: {
    title: '清算价值',
    english: 'Liquidation value',
    body: [
      '清算这家公司时拿到的现金。清算是「退出」行动的一种，也是违约时被迫做的事。',
      '清算不看行业倍数，也不会让它变动。',
      '没有重组的衰退期公司，终局按牌上印的清算价值记分。清算时才有的技能加成，终局不算。',
    ],
    related: ['exit', 'default', 'scoring', 'restructured'],
  },
  acquireEffect: {
    title: '收购时效果',
    body: [
      '买下公司的那一刻触发一次，从手牌买和当场买都算。它不是技能，不用配齐需要。恶意收购和创始公司不触发，龙头没有收购时效果。',
      ...ACQUIRE_LINES,
    ],
    related: ['acquire', 'skill', 'debt'],
  },
  skill: {
    title: '公司技能',
    body: [
      `${REGULAR.length} 家公司每家一个技能，互不重复，每个对应一个估值术语。`,
      '持有时：你持有它就一直有效。经营时：做「经营」时发动，每家公司每年一次。离场时：出售或清算它时触发。',
      '需要没有配齐，技能不生效，牌上的技能框变成红色斜纹。',
      '技能跟着公司走。被恶意收购的公司，技能归新主人。',
      '持有时技能给的现金只改变当年收到的钱，不进当前现金流，也不进终值。',
    ],
    related: ['supply', 'operate', 'acquireEffect'],
  },
  driver: {
    title: '驱动牌',
    english: 'Value drivers',
    body: [
      `改变公司价值的牌，一共 ${DRIVER_CARDS.length - REPORT_CARDS.length} 张，每种对应一个估值术语。牌库里还有 ${REPORT_CARDS.length} 张研究报告里随机的 ${P.REPORTS} 张。靠调研抽到。`,
      `多数在「经营」行动里打出，每次至多 2 张，付牌上的费用，用后弃掉。只能用在自己的公司上。解锁了「组合经营」之后不限张数，超出的每张多付 ${P.COMBO_CASH} 现金。`,
      '「流动性折价」在收购的同时打出，从手牌买和当场买都可以；「控制权溢价」在出售的同时打出。它们都不占经营的张数，每次限 1 张。',
      '「恶意收购」在做「收购」行动时打出，代替从手牌买公司，也不占经营的张数。用不上时，可以在自己的回合弃掉它，换抽 1 张驱动牌。',
    ],
    related: ['driverCost', 'operate', 'hostile', 'research'],
  },
  driverCost: {
    title: '驱动牌的费用',
    body: [
      '牌名右边圆圈里的数字，打出这张牌时付这么多现金。0 表示免费。',
      '主动派和「成本领先」各让它便宜 2，被动派让它贵 2。先把加减算在一起，最低 0。圆圈里是算好之后的数。',
      PASSIVE_SCOPE,
    ],
    related: ['driver', 'operate', 'philosophy'],
  },
};

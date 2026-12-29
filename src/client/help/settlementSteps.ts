import { P } from '#src/v3/data/params';

export type SettlementStep = { name: string; english: string; text: string };

/** The ten settlement step cards, in the order they lie on the table. */
export const SETTLEMENT_STEPS: SettlementStep[] = [
  {
    name: '货币的时间价值',
    english: 'Time value of money',
    text: `按此刻手里的现金，每满 ${P.DEP} 得 1 利息。`,
  },
  {
    name: '外购',
    english: 'Outsourcing',
    text: `每个放在别人公司上的订单标记，付那家公司的主人 ${P.OUT_FEE} 现金。`,
  },
  {
    name: '自由现金流',
    english: 'Free cash flow',
    text: '收取所有公司的当前现金流，负数要付钱。宏观牌「今年」栏、行业特性和持有时技能给的加减都在这一步算。',
  },
  {
    name: '再投资',
    english: 'Reinvestment',
    text: '每家还有空格的初创、成长公司，选择付或不付。付了走一格，从明年起按新的现金流收。',
  },
  {
    name: '利息支出',
    english: 'Interest expense',
    text: `每个债务标记付 ${P.INT_C} + 所在公司的风险，再按利率环境加减。欠款也在这一步还。`,
  },
  {
    name: '违约',
    english: 'Default',
    text: '前面几步付不出钱的玩家清算公司，直到付清。全部清算仍不够，现金记为 0，没有人出局。',
  },
  {
    name: '衰退、专利、品牌',
    english: 'Decline, patents, brand',
    text: '没有重组的衰退期公司放 1 个减值标记。成熟期医药公司拿掉 1 个专利标记。消费业公司每满 3 次结算放 1 个效率标记。',
  },
  {
    name: '均值回归',
    english: 'Mean reversion',
    text: '每个行业倍数向自己的基准移 1 格。',
  },
  {
    name: '投资理念',
    english: 'Investment philosophy',
    text: '第 1、3、5 年，从起始玩家开始，每人翻定一块理念板块。',
  },
  {
    name: '新的一年',
    english: 'New year',
    text: `手牌弃到 ${P.HAND} 张。公开市场弃掉最左边 ${P.ROT} 张（2 人局 ${P.ROT2} 张），每张让它的行业倍数 +1 格。换掉亮得最久的里程碑，移交起始玩家，翻下一张宏观牌。`,
  },
];

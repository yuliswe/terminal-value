// Generated from the game design data. Edit the design, then regenerate.
import type { SkillId } from '#src/game/types';

export const SKILLS: Record<
  SkillId,
  { name: string; english: string; text: string }
> = {
  cashBurn: {
    name: '烧钱扩张',
    english: 'Cash burn',
    text: '每次行动可以给它多放 1 个增长标记：一般 3 个，成长派 4 个。',
  },
  employeeOptions: {
    name: '员工期权',
    english: 'Employee options',
    text: '它的再投资成本 −1，最低 1；它长大时，你拿 1 个稀释标记。',
  },
  operatingLeverage: {
    name: '经营杠杆',
    english: 'Operating leverage',
    text: '它长大时，免费放 1 个效率标记。',
  },
  firstMover: {
    name: '先发优势',
    english: 'First-mover advantage',
    text: '收购它的同时，可以立即付它的再投资成本，给它放 1 个增长标记。',
  },
  netOperatingLosses: {
    name: '亏损结转',
    english: 'Net operating losses',
    text: '它长大时，你得 5 现金。',
  },
  networkEffect: {
    name: '网络效应',
    english: 'Network effect',
    text: '给它放第 3 个及之后的增长标记不用付成本。',
  },
  brand: {
    name: '品牌',
    english: 'Brand',
    text: '每次行动给它放的第一个增长标记，成本 −2，最低 1。',
  },
  retainedEarnings: {
    name: '留存收益',
    english: 'Retained earnings',
    text: '年末收现金流时，可以不收它的现金流，改为在它上面免费放 1 个增长标记。',
  },
  financingRound: {
    name: '融资轮',
    english: 'Financing round',
    text: '你每次增发时，在它上面免费放 1 个增长标记。',
  },
  takeoverTarget: {
    name: '并购标的',
    english: 'Takeover target',
    text: '出售它时按高一档的行业倍数读售价，最高 10。',
  },
  verticalIntegration: {
    name: '产业链',
    english: 'Vertical integration',
    text: '你另有至少 1 家资源业公司时，视为多 1 个效率标记。',
  },
  netCash: {
    name: '净现金',
    english: 'Net cash',
    text: '收购它之后，立即得 4 现金。',
  },
  buyback: {
    name: '回购',
    english: 'Buyback',
    text: '年末收现金流时，可以不收它的现金流，改为弃掉你的 1 个稀释标记。',
  },
  moat: {
    name: '护城河',
    english: 'Moat',
    text: '不受「做空报告」影响，「行业利空」也不会给它放减值标记。',
  },
  lowBeta: {
    name: '低贝塔',
    english: 'Low beta',
    text: '买入时，按当前倍数和基准倍数 8 中较低的读价；出售和市场定价派终局计分时，按较高的读。',
  },
  sumOfTheParts: {
    name: '分部估值',
    english: 'Sum of the parts',
    text: '出售它时，额外得 4 现金。',
  },
  license: {
    name: '牌照',
    english: 'License',
    text: '持有它时，你的债务上限 +1。',
  },
  crossHoldings: {
    name: '交叉持股',
    english: 'Cross holdings',
    text: '终局时，你每拥有 1 家其他公司，多得 2 分。',
  },
  collateral: {
    name: '资产抵押',
    english: 'Collateral',
    text: '持有它时，你每次发债多得 5 现金。',
  },
  creditRating: {
    name: '投资级评级',
    english: 'Credit rating',
    text: '持有它时，你每年少付 2 点债务利息，最低 0。',
  },
  managementChange: {
    name: '管理层更换',
    english: 'Management change',
    text: '经营行动中，可以免费让它的风险 −1，每次行动限一次。',
  },
  cyclical: {
    name: '周期性',
    english: 'Cyclical',
    text: '年末收现金流时，今年的宏观牌让资源业倍数上升，它多给 2；下降则少给 2，最低到 0。',
  },
  reserves: {
    name: '储量',
    english: 'Reserves',
    text: '年末收现金流时，今年的宏观牌让资源业倍数上升，它多给 3。',
  },
  defensive: {
    name: '防御性',
    english: 'Defensive',
    text: '当年事件类宏观牌不会减少它的现金流；今年的宏观牌让任何一个行业的倍数下降时，它多给 1。',
  },
  financialLeverage: {
    name: '财务杠杆',
    english: 'Financial leverage',
    text: '年末收现金流时，你每有 1 个债务标记，它多给 1，最多 2。',
  },
  consolidation: {
    name: '行业整合',
    english: 'Consolidation',
    text: '出售它时额外得 3 现金，出售后行业倍数不下降。',
  },
  shellCompany: {
    name: '壳资源',
    english: 'Shell company',
    text: '清算它时多得 3 现金，并且可以立即从手牌收购一家公司，不需要满仓。',
  },
  turnaround: {
    name: '困境反转',
    english: 'Turnaround',
    text: '经营行动中，可以付 10 现金让它停止衰退；已有的减值标记保留。',
  },
  longTail: {
    name: '长尾需求',
    english: 'Long tail',
    text: '衰退不会让它的现金流低于 2。',
  },
  hiddenAssets: {
    name: '隐蔽资产',
    english: 'Hidden assets',
    text: '清算它时，得到双倍的清算价值。',
  },
};

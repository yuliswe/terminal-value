// Generated from the game design data. Edit the design, then regenerate.
import type { SettlementStepSpec } from '#src/game/types';

export const SETTLEMENT_STEPS: SettlementStepSpec[] = [
  {
    name: '均值回归',
    english: 'Mean reversion',
    text: '每个行业倍数向基准移动 1 格。科技的基准是 9，其余是 8。',
  },
  {
    name: '宏观环境',
    english: 'Macro environment',
    text: '执行今年的宏观牌。对行业倍数的改变留下来；它放的减值和效率标记是永久的。',
  },
  {
    name: '货币的时间价值',
    english: 'Time value of money',
    text: '按此刻手里的现金，每满 10 得 1 利息。',
  },
  {
    name: '自由现金流',
    english: 'Free cash flow',
    text: '每人收取自己所有公司的现金流之和。现金流为负的公司要你付钱。',
  },
  {
    name: '利息支出',
    english: 'Interest expense',
    text: '每个债务标记付 1 现金。',
  },
  {
    name: '违约',
    english: 'Default',
    text: '第 4、5 步付不出钱的玩家清算公司，直到付清。全部清算仍不够，现金记为 0。',
  },
  {
    name: '衰退',
    english: 'Decline',
    text: '每家衰退期公司放 1 个减值标记。现金流已经是 0 或已重组的不放。',
  },
  {
    name: '投资理念',
    english: 'Investment philosophy',
    text: '第 1、3、5 年：从起始玩家开始，每人翻定一块理念板块。',
  },
  {
    name: '新的一年',
    english: 'New year',
    text: '手牌弃到 6 张。弃掉市场最左边 2 张，每张公司牌让该行业倍数 +1。公司转正，移交起始玩家，翻下一张宏观牌。',
  },
];

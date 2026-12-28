// Generated from the game design data. Edit the design, then regenerate.
import type { PhilosophySpec } from '#src/game/types';

export const PHILOSOPHIES: PhilosophySpec[] = [
  {
    tile: 'financing',
    name: '融资之道',
    sides: [
      {
        id: 'leverage',
        name: '杠杆派',
        english: 'Leverage',
        lines: [
          { label: '加成', text: '每年少付 2 点债务利息，债务上限 +1。' },
          { label: '放弃', text: '永久不能增发。' },
        ],
      },
      {
        id: 'equity',
        name: '股权派',
        english: 'Equity',
        lines: [
          { label: '加成', text: '每次增发多得 2 现金。' },
          {
            label: '放弃',
            text: '永久不能发债；已有的债务照常付息，仍可还债。',
          },
        ],
      },
    ],
  },
  {
    tile: 'picking',
    name: '选股之道',
    sides: [
      {
        id: 'growth',
        name: '成长派',
        english: 'Growth',
        lines: [
          {
            label: '加成',
            text: '再投资成本 −1；每家公司每次行动最多放 3 个增长标记。',
          },
          { label: '放弃', text: '永久不能收购衰退期公司。' },
        ],
      },
      {
        id: 'value',
        name: '价值派',
        english: 'Value',
        lines: [
          {
            label: '加成',
            text: '收购成熟期公司价格 −10，衰退期公司 −7，最低 1。',
          },
          { label: '放弃', text: '永久不能收购初创期公司。' },
        ],
      },
    ],
  },
  {
    tile: 'valuation',
    name: '估值之道',
    sides: [
      {
        id: 'intrinsic',
        name: '内在价值派',
        english: 'Intrinsic value',
        lines: [
          { label: '终局', text: '按终值计分，终值倍数读牌上的风险刻度。' },
          { label: '安全边际', text: '收购时，价格减去该公司的定价基数。' },
        ],
      },
      {
        id: 'market',
        name: '市场定价派',
        english: 'Relative valuation',
        lines: [
          { label: '终局', text: '按市场价计分，现金流 × 行业倍数。' },
          {
            label: '交易',
            text: '任何时候退出后，都可以立即从手牌收购一家公司。',
          },
        ],
      },
    ],
  },
];

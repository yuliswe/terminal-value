// Generated from the game design data. Edit the design, then regenerate.
import type { MilestoneId, MilestoneSpec } from '#src/game/types';

export const MILESTONES: Record<MilestoneId, MilestoneSpec> = {
  scale: { id: 'scale', name: '规模', text: '拥有 5 家公司。', always: true },
  capital: {
    id: 'capital',
    name: '资本',
    text: '现金不少于 110，且没有债务标记。',
    always: true,
  },
  cashCow: {
    id: 'cashCow',
    name: '现金牛',
    text: '所有公司的现金流合计不少于 26。',
    always: false,
  },
  growthEngine: {
    id: 'growthEngine',
    name: '成长引擎',
    text: '所有公司上的增长标记合计不少于 12。',
    always: false,
  },
  steady: {
    id: 'steady',
    name: '稳健',
    text: '至少 4 家公司，且风险合计不超过 3。',
    always: false,
  },
  leader: {
    id: 'leader',
    name: '行业龙头',
    text: '同一行业拥有 3 家公司。',
    always: false,
  },
  diversified: {
    id: 'diversified',
    name: '分散投资',
    text: '四个行业各至少有 1 家公司。',
    always: false,
  },
  lifecycle: {
    id: 'lifecycle',
    name: '生命周期',
    text: '拥有至少三个不同阶段的公司。',
    always: false,
  },
  star: {
    id: 'star',
    name: '明星公司',
    text: '有一家公司的当前现金流不少于 7。',
    always: false,
  },
  coverage: {
    id: 'coverage',
    name: '利息保障',
    text: '至少 2 个债务标记，且所有公司的现金流合计不少于 16。',
    always: false,
  },
  exits4: {
    id: 'exits4',
    name: '成功退出',
    text: '已完成 4 次退出，出售或清算都算。',
    always: false,
  },
  exits6: {
    id: 'exits6',
    name: '交易高手',
    text: '已完成 6 次退出。',
    always: false,
  },
};

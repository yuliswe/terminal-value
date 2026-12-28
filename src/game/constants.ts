import type { ActionSlot, Industry, Stage } from '#src/game/types';

export const INDUSTRIES: Industry[] = [
  'tech',
  'consumer',
  'finance',
  'resources',
];
export const STAGES: Stage[] = ['startup', 'growth', 'mature', 'decline'];
export const ACTION_SLOTS: ActionSlot[] = [
  'research',
  'acquire',
  'operate',
  'finance',
  'exit',
];

export const MULTIPLE_MIN = 6;
export const MULTIPLE_MAX = 10;
export const BASELINE: Record<Industry, number> = {
  tech: 9,
  consumer: 8,
  finance: 8,
  resources: 8,
};

/** Terminal multiple is this minus the company's risk. */
export const TERMINAL_BASE = 10;
export const RISK_MAX = 4;

export const MAX_YEARS = 10;
export const ACTIONS_PER_YEAR = 3;
export const PHILOSOPHY_YEARS = [1, 3, 5];
export const MAX_HOLDINGS = 5;
export const HAND_LIMIT = 6;
export const MARKET_SIZE = 4;
export const MARKET_ROTATION = 2;
export const STARTING_HAND = 4;
export const STARTING_CASH = 25;
/** Extra starting cash by seat, counted from the start player, in a 4-player game. */
export const FOUR_PLAYER_SEAT_BONUS = [0, 0, 1, 1];

export const DEBT_CASH = 10;
export const EQUITY_CASH = 7;
export const EQUITY_PHILOSOPHY_BONUS = 2;
export const DEBT_PENALTY = 10;
export const DILUTION_PENALTY = 10;
export const LEVERAGE_INTEREST_CUT = 2;
export const CREDIT_RATING_INTEREST_CUT = 2;
export const COLLATERAL_BONUS = 5;
export const DEPOSIT_STEP = 10;

export const REINVEST_LIMIT = 2;
export const GROWTH_REINVEST_LIMIT = 3;
export const VALUE_DISCOUNT_MATURE = 10;
export const VALUE_DISCOUNT_DECLINE = 7;
export const MAX_DRIVERS_PER_OPERATE = 2;
export const TURNAROUND_COST = 10;
export const NET_CASH_BONUS = 4;
export const NOL_BONUS = 5;
export const SUM_OF_PARTS_BONUS = 4;
export const CONSOLIDATION_BONUS = 3;
export const SHELL_BONUS = 3;
export const CROSS_HOLDING_POINTS = 2;
export const LONG_TAIL_FLOOR = 2;

export const MILESTONES_IN_PLAY = 7;
export const MILESTONE_POINTS = [10, 6, 4];
export const MILESTONES_TO_END = 5;
export const CAPITAL_CASH = 110;
export const CASH_COW_FLOW = 26;
export const GROWTH_ENGINE_MARKERS = 12;
export const STAR_FLOW = 7;
export const COVERAGE_FLOW = 16;

export const INDUSTRY_NAMES: Record<Industry, string> = {
  tech: '科技',
  consumer: '消费',
  finance: '金融',
  resources: '资源',
};
export const STAGE_NAMES: Record<Stage, string> = {
  startup: '初创',
  growth: '成长',
  mature: '成熟',
  decline: '衰退',
};
export const SLOT_NAMES: Record<ActionSlot, string> = {
  research: '调研',
  acquire: '收购',
  operate: '经营',
  finance: '融资',
  exit: '退出',
};

import { companyOf } from '#src/game/cards';
import { INDUSTRY_NAMES, RISK_MAX } from '#src/game/constants';
import { addLog, drawToHand, moveMultiple, placeGrowth } from '#src/game/draft';
import { ensure } from '#src/game/errors';
import {
  currentCashFlow,
  findHolding,
  growthRoom,
  riskOf,
} from '#src/game/rules';
import type {
  DriverTargets,
  DriverType,
  GameState,
  Holding,
  Stage,
} from '#src/game/types';

type Context = {
  draft: GameState;
  playerIndex: number;
  targets: DriverTargets;
};

/** Applies a driver card and returns a short description for the log. */
type Effect = (context: Context) => string;

function ownHolding(context: Context, cardId: string | undefined): Holding {
  const player = context.draft.players[context.playerIndex];
  const holding = cardId ? findHolding(player, cardId) : undefined;
  ensure(holding, '请选择你自己的一家公司');
  return holding;
}

function ownHoldingInStage(context: Context, stages: Stage[]): Holding {
  const holding = ownHolding(context, context.targets.target);
  ensure(
    stages.includes(companyOf(holding.cardId).stage),
    '这张牌不能用在这个阶段的公司上'
  );
  return holding;
}

function nameOf(holding: Holding): string {
  return companyOf(holding.cardId).name;
}

function addEfficiency(context: Context, stages: Stage[]): string {
  const holding = ownHoldingInStage(context, stages);
  holding.efficiency += 1;
  return `${nameOf(holding)} 放 1 个效率标记`;
}

function lowerRisk(holding: Holding): void {
  if (riskOf(holding) > 0) holding.riskMod -= 1;
}

const wacc: Effect = context => {
  const holding = ownHolding(context, context.targets.target);
  ensure(riskOf(holding) > 0, '这家公司的风险已经是 0');
  lowerRisk(holding);
  return `${nameOf(holding)} 风险 −1`;
};

const moat: Effect = context => {
  const holding = ownHolding(context, context.targets.target);
  ensure(!holding.moat || riskOf(holding) > 0, '这家公司已经有护城河');
  lowerRisk(holding);
  holding.moat = true;
  return `${nameOf(holding)} 风险 −1，并得到护城河`;
};

const rnd: Effect = context => {
  const holding = ownHoldingInStage(context, ['startup', 'growth']);
  ensure(growthRoom(holding) > 0, '这家公司的增长潜力已经放满');
  const placed = placeGrowth({ ...context, holding, count: 2 });
  return `${nameOf(holding)} 免费放 ${placed} 个增长标记`;
};

const synergy: Effect = context => {
  const first = ownHolding(context, context.targets.target);
  const second = ownHolding(context, context.targets.target2);
  ensure(first !== second, '请选择两家不同的公司');
  ensure(
    companyOf(first.cardId).industry === companyOf(second.cardId).industry,
    '两家公司要在同一行业'
  );
  first.efficiency += 1;
  second.efficiency += 1;
  return `${nameOf(first)} 和 ${nameOf(second)} 各放 1 个效率标记`;
};

const restructure: Effect = context => {
  const holding = ownHoldingInStage(context, ['decline']);
  ensure(!holding.restructured, '这家公司已经重组过');
  holding.impairment = 0;
  holding.restructured = true;
  return `${nameOf(holding)} 移除所有减值标记，此后不再衰退`;
};

const normalize: Effect = context => {
  const holding = ownHolding(context, context.targets.target);
  ensure(holding.impairment > 0, '这家公司没有减值标记');
  holding.impairment -= 1;
  return `${nameOf(holding)} 移除 1 个减值标记`;
};

const workingCapital: Effect = ({ draft, playerIndex }) => {
  const player = draft.players[playerIndex];
  player.cash += player.holdings.length;
  return `得 ${player.holdings.length} 现金`;
};

const dividend: Effect = context => {
  const holding = ownHoldingInStage(context, ['mature', 'decline']);
  const player = context.draft.players[context.playerIndex];
  const paid = Math.max(currentCashFlow(holding, player), 0);
  player.cash += paid;
  return `${nameOf(holding)} 付 ${paid} 现金`;
};

const dueDiligence: Effect = ({ draft, playerIndex }) => {
  const drawn = drawToHand(draft, draft.players[playerIndex], 2);
  return `抽 ${drawn} 张牌`;
};

function rate(delta: number): Effect {
  return ({ draft, targets }) => {
    const { industry } = targets;
    ensure(industry, '请选择一个行业');
    moveMultiple(draft, industry, delta);
    return `${INDUSTRY_NAMES[industry]}倍数 ${delta > 0 ? '+1' : '−1'}，现在是 ${draft.multiples[industry]}`;
  };
}

const short: Effect = ({ draft, playerIndex, targets }) => {
  const owner = draft.players.find(
    (player, index) =>
      index !== playerIndex &&
      targets.target !== undefined &&
      findHolding(player, targets.target)
  );
  const holding = owner && findHolding(owner, targets.target!);
  ensure(owner && holding, '请选择对手的一家公司');
  ensure(!holding.moat, '有护城河的公司不受做空报告影响');
  ensure(riskOf(holding) < RISK_MAX, '这家公司的风险已经是 4');
  holding.riskMod += 1;
  return `${owner.name} 的 ${nameOf(holding)} 风险 +1`;
};

const notInOperate: Effect = () => {
  ensure(false, '这张牌要在出售或收购时打出');
  return '';
};

export const DRIVER_EFFECTS: Record<DriverType, Effect> = {
  margin: context => addEfficiency(context, ['mature', 'decline']),
  scale: context => addEfficiency(context, ['startup', 'growth']),
  wacc,
  moat,
  rnd,
  synergy,
  restructure,
  normalize,
  workingCapital,
  dividend,
  dueDiligence,
  upgrade: rate(1),
  downgrade: rate(-1),
  short,
  controlPremium: notInOperate,
  illiquidity: notInOperate,
};

export function logDriver(
  draft: GameState,
  playerIndex: number,
  cardName: string,
  effect: string
): void {
  const player = draft.players[playerIndex];
  addLog(draft, playerIndex, `${player.name} 打出「${cardName}」：${effect}`);
}

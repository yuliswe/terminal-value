import { cardName, companyOf, isCompany } from '#src/game/cards';
import {
  BASELINE,
  DEPOSIT_STEP,
  HAND_LIMIT,
  INDUSTRIES,
  INDUSTRY_NAMES,
  LONG_TAIL_FLOOR,
  MARKET_ROTATION,
  MULTIPLE_MAX,
  MULTIPLE_MIN,
  PHILOSOPHY_YEARS,
} from '#src/game/constants';
import { MACROS } from '#src/game/data/macros';
import { addLog, drawCard, moveMultiple, placeGrowth } from '#src/game/draft';
import {
  currentCashFlow,
  growthRoom,
  interestDue,
  skillOf,
  yearEndCashFlow,
} from '#src/game/rules';
import type {
  Decision,
  GameState,
  Holding,
  Industry,
  Player,
} from '#src/game/types';

/**
 * The nine year-end steps. Each returns true when it is complete. A step that
 * needs a player's choice sets `draft.decision` and returns false; it runs
 * again from the top once the choice has been recorded.
 */
type Step = (draft: GameState) => boolean;

function log(
  draft: GameState,
  text: string,
  playerIndex: number | null = null
) {
  addLog(draft, playerIndex, text, 'settlement');
}

function clampMultiple(value: number): number {
  return Math.max(MULTIPLE_MIN, Math.min(MULTIPLE_MAX, value));
}

function describeMultiples(draft: GameState): string {
  return INDUSTRIES.map(
    industry => `${INDUSTRY_NAMES[industry]} ${draft.multiples[industry]}`
  ).join('，');
}

const meanReversion: Step = draft => {
  for (const industry of INDUSTRIES) {
    const gap = BASELINE[industry] - draft.multiples[industry];
    draft.multiples[industry] += Math.sign(gap);
  }
  log(draft, `① 均值回归：${describeMultiples(draft)}`);
  return true;
};

function placeStructuralMarkers(
  draft: GameState,
  industry: Industry,
  headwind: boolean
): void {
  const affected = draft.players.flatMap(player =>
    player.holdings.filter(
      holding => companyOf(holding.cardId).industry === industry
    )
  );
  for (const holding of affected) {
    if (!headwind) holding.efficiency += 1;
    else if (!holding.moat) holding.impairment += 1;
  }
}

const applyMacro: Step = draft => {
  const spec = MACROS[draft.macro];
  for (const industry of INDUSTRIES) {
    const delta = spec.multiples[industry] ?? 0;
    draft.multiples[industry] = clampMultiple(
      draft.multiples[industry] + delta
    );
  }
  if (spec.structural) {
    const [direction, industry] = draft.macro.split('-') as [string, Industry];
    placeStructuralMarkers(draft, industry, direction === 'headwind');
  }
  log(draft, `② 宏观环境「${spec.name}」：${describeMultiples(draft)}`);
  return true;
};

const depositInterest: Step = draft => {
  if (draft.macro === 'inflation') {
    log(draft, '③ 货币的时间价值：通货膨胀，今年没有存款利息');
    return true;
  }
  const lines = draft.players.map(player => {
    const interest = Math.floor(Math.max(player.cash, 0) / DEPOSIT_STEP);
    player.cash += interest;
    return `${player.name} +${interest}`;
  });
  log(draft, `③ 货币的时间价值：${lines.join('，')}`);
  return true;
};

function retainOffer(
  draft: GameState,
  playerIndex: number,
  holding: Holding
): Decision | null {
  const player = draft.players[playerIndex];
  const skill = skillOf(holding);
  const amount = yearEndCashFlow(holding, player, draft.macro);
  if (amount < 0) return null;
  const base = { playerIndex, cardId: holding.cardId, amount };
  if (skill === 'retainedEarnings' && growthRoom(holding) > 0)
    return { kind: 'retain', skill, ...base };
  if (skill === 'buyback' && player.dilution > 0)
    return { kind: 'retain', skill, ...base };
  return null;
}

function nextRetainDecision(draft: GameState): Decision | null {
  const asked = draft.settlement!.retainAsked;
  for (const [playerIndex, player] of draft.players.entries()) {
    for (const holding of player.holdings) {
      if (asked.includes(holding.cardId)) continue;
      const offer = retainOffer(draft, playerIndex, holding);
      if (offer) return offer;
    }
  }
  return null;
}

/** Cash one company pays this year, after an accepted retain or buyback. */
function collectFromHolding(
  draft: GameState,
  playerIndex: number,
  holding: Holding
): number {
  const player = draft.players[playerIndex];
  const flow = yearEndCashFlow(holding, player, draft.macro);
  if (!draft.settlement!.retainAccepted.includes(holding.cardId)) return flow;
  if (skillOf(holding) === 'retainedEarnings')
    placeGrowth({ draft, playerIndex, holding, count: 1 });
  else player.dilution -= 1;
  return 0;
}

const collectCashFlow: Step = draft => {
  const offer = nextRetainDecision(draft);
  if (offer) {
    draft.decision = offer;
    return false;
  }
  const lines = draft.players.map((player, playerIndex) => {
    const income = player.holdings.reduce(
      (sum, holding) => sum + collectFromHolding(draft, playerIndex, holding),
      0
    );
    player.cash += income;
    return `${player.name} ${income >= 0 ? '+' : ''}${income}`;
  });
  log(draft, `④ 自由现金流：${lines.join('，')}`);
  return true;
};

const payInterest: Step = draft => {
  const lines = draft.players
    .filter(player => player.debt > 0)
    .map(player => {
      const interest = interestDue(player, draft.macro);
      player.cash -= interest;
      return `${player.name} −${interest}`;
    });
  log(draft, `⑤ 利息支出：${lines.length ? lines.join('，') : '没有人有债务'}`);
  return true;
};

const resolveDefaults: Step = draft => {
  for (const [playerIndex, player] of draft.players.entries()) {
    if (player.cash >= 0) continue;
    if (player.holdings.length > 0) {
      draft.decision = {
        kind: 'default',
        playerIndex,
        shortfall: -player.cash,
      };
      return false;
    }
    log(draft, `⑥ 违约：${player.name} 清算后仍不够，现金记为 0`, playerIndex);
    player.cash = 0;
  }
  return true;
};

function declines(holding: Holding, player: Player): boolean {
  if (companyOf(holding.cardId).stage !== 'decline') return false;
  if (holding.restructured) return false;
  const floor = skillOf(holding) === 'longTail' ? LONG_TAIL_FLOOR : 0;
  return currentCashFlow(holding, player) > floor;
}

const decline: Step = draft => {
  const names: string[] = [];
  for (const player of draft.players) {
    for (const holding of player.holdings) {
      if (!declines(holding, player)) continue;
      holding.impairment += 1;
      names.push(cardName(holding.cardId));
    }
  }
  log(
    draft,
    `⑦ 衰退：${names.length ? names.join('、') + ' 各 −1' : '没有公司衰退'}`
  );
  return true;
};

function hasOpenTile(player: Player): boolean {
  const { financing, picking, valuation } = player.philosophies;
  return !financing || !picking || !valuation;
}

const philosophy: Step = draft => {
  if (!PHILOSOPHY_YEARS.includes(draft.year)) return true;
  const settlement = draft.settlement!;
  const count = draft.players.length;
  while (settlement.philosophyDone < count) {
    const playerIndex = (draft.startIndex + settlement.philosophyDone) % count;
    if (hasOpenTile(draft.players[playerIndex])) {
      draft.decision = { kind: 'philosophy', playerIndex };
      return false;
    }
    settlement.philosophyDone += 1;
  }
  return true;
};

function rotateMarket(draft: GameState): void {
  const removed = draft.market.splice(0, MARKET_ROTATION);
  for (const cardId of removed) {
    if (!cardId) continue;
    draft.discard.push(cardId);
    // Market buying: buyers who are not at the table take the company.
    if (isCompany(cardId)) moveMultiple(draft, companyOf(cardId).industry, 1);
  }
  for (let i = 0; i < removed.length; i++)
    draft.market.push(drawCard(draft) ?? null);
}

const newYear: Step = draft => {
  for (const [playerIndex, player] of draft.players.entries()) {
    const excess = player.hand.length - HAND_LIMIT;
    if (excess > 0) {
      draft.decision = { kind: 'discard', playerIndex, count: excess };
      return false;
    }
  }
  rotateMarket(draft);
  for (const player of draft.players) {
    player.usedSlots = [];
    for (const holding of player.holdings) holding.isNew = false;
  }
  log(draft, `⑨ 新的一年：市场买盘之后 ${describeMultiples(draft)}`);
  return true;
};

const STEPS: Step[] = [
  meanReversion,
  applyMacro,
  depositInterest,
  collectCashFlow,
  payInterest,
  resolveDefaults,
  decline,
  philosophy,
  newYear,
];

export function beginSettlement(draft: GameState): void {
  draft.phase = 'settlement';
  draft.settlement = {
    step: 0,
    retainAsked: [],
    retainAccepted: [],
    philosophyDone: 0,
  };
  addLog(draft, null, `第 ${draft.year} 年财年结算`, 'system');
}

/** Runs steps until one waits for a player. Returns true when all are done. */
export function runSettlement(draft: GameState): boolean {
  const settlement = draft.settlement!;
  while (settlement.step < STEPS.length) {
    if (!STEPS[settlement.step](draft)) return false;
    settlement.step += 1;
  }
  return true;
}

import { companyOf } from '#src/game/cards';
import {
  CAPITAL_CASH,
  CASH_COW_FLOW,
  COVERAGE_FLOW,
  GROWTH_ENGINE_MARKERS,
  INDUSTRIES,
  MAX_HOLDINGS,
  STAR_FLOW,
} from '#src/game/constants';
import { currentCashFlow, riskOf, totalCashFlow } from '#src/game/rules';
import type { GameState, MilestoneId, Seat } from '#src/game/types';

type Check = (seat: Seat) => boolean;

function countDistinct<T>(values: T[]): number {
  return new Set(values).size;
}

const CHECKS: Record<MilestoneId, Check> = {
  scale: seat => seat.holdings.length >= MAX_HOLDINGS,
  capital: seat => seat.cash >= CAPITAL_CASH && seat.debt === 0,
  cashCow: seat => totalCashFlow(seat) >= CASH_COW_FLOW,
  growthEngine: seat =>
    seat.holdings.reduce((sum, holding) => sum + holding.growth, 0) >=
    GROWTH_ENGINE_MARKERS,
  steady: seat =>
    seat.holdings.length >= 4 &&
    seat.holdings.reduce((sum, holding) => sum + riskOf(holding), 0) <= 3,
  leader: seat =>
    INDUSTRIES.some(
      industry =>
        seat.holdings.filter(
          holding => companyOf(holding.cardId).industry === industry
        ).length >= 3
    ),
  diversified: seat =>
    countDistinct(
      seat.holdings.map(holding => companyOf(holding.cardId).industry)
    ) >= 4,
  lifecycle: seat =>
    countDistinct(
      seat.holdings.map(holding => companyOf(holding.cardId).stage)
    ) >= 3,
  star: seat =>
    seat.holdings.some(holding => currentCashFlow(holding, seat) >= STAR_FLOW),
  coverage: seat => seat.debt >= 2 && totalCashFlow(seat) >= COVERAGE_FLOW,
  exits4: seat => seat.exits >= 4,
  exits6: seat => seat.exits >= 6,
};

export function meetsMilestone(seat: Seat, id: MilestoneId): boolean {
  return CHECKS[id](seat);
}

/** A two-player game uses only the first two places on each milestone. */
export function milestoneSlots(playerCount: number): number {
  return playerCount === 2 ? 2 : 3;
}

type MilestoneBoard = Pick<GameState, 'milestones' | 'claims'> & {
  players: Seat[];
};

export function claimableMilestones(
  board: MilestoneBoard,
  playerIndex: number
): MilestoneId[] {
  const seat = board.players[playerIndex];
  const slots = milestoneSlots(board.players.length);
  return board.milestones.filter(id => {
    const taken = board.claims[id] ?? [];
    return (
      !seat.milestones.includes(id) &&
      taken.length < slots &&
      meetsMilestone(seat, id)
    );
  });
}

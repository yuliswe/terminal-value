import { companyOf } from '#src/game/cards';
import {
  CROSS_HOLDING_POINTS,
  DEBT_PENALTY,
  DILUTION_PENALTY,
} from '#src/game/constants';
import {
  currentCashFlow,
  hasSkill,
  marketMultiple,
  terminalMultiple,
} from '#src/game/rules';
import type {
  GameResult,
  GameState,
  Holding,
  Industry,
  ScoreLine,
  Seat,
  ValuationSide,
} from '#src/game/types';

type Multiples = Record<Industry, number>;

function scoreCompany(args: {
  holding: Holding;
  seat: Seat;
  valuation: ValuationSide;
  multiples: Multiples;
}): ScoreLine['companies'][number] {
  const { holding, seat, valuation, multiples } = args;
  const cashFlow = currentCashFlow(holding, seat);
  const multiple =
    valuation === 'market'
      ? marketMultiple(companyOf(holding.cardId), multiples)
      : terminalMultiple(holding);
  // A company bought in the final year never went through a settlement,
  // so it scores what was paid for it instead of a terminal value.
  const value = holding.isNew ? holding.paid : Math.max(cashFlow, 0) * multiple;
  return {
    cardId: holding.cardId,
    cashFlow,
    multiple,
    value,
    atCost: holding.isNew,
  };
}

export function scoreSeat(
  seat: Seat,
  playerIndex: number,
  multiples: Multiples
): ScoreLine {
  // A player who never fixed a valuation philosophy scores as intrinsic.
  const valuation = seat.philosophies.valuation ?? 'intrinsic';
  const companies = seat.holdings.map(holding =>
    scoreCompany({ holding, seat, valuation, multiples })
  );
  const crossHoldings = hasSkill(seat, 'crossHoldings')
    ? CROSS_HOLDING_POINTS * (seat.holdings.length - 1)
    : 0;
  const total =
    seat.cash +
    companies.reduce((sum, company) => sum + company.value, 0) +
    crossHoldings -
    DEBT_PENALTY * seat.debt -
    DILUTION_PENALTY * seat.dilution +
    seat.milestonePoints;
  return {
    playerIndex,
    cash: seat.cash,
    valuation,
    companies,
    crossHoldings,
    debt: seat.debt,
    dilution: seat.dilution,
    milestonePoints: seat.milestonePoints,
    total,
  };
}

/**
 * Every seat's score as if the game ended at this moment. It reads only what
 * is public on the table, so any viewer can work it out for any player.
 */
export function scoreSeats(players: Seat[], multiples: Multiples): ScoreLine[] {
  return players.map((player, index) => scoreSeat(player, index, multiples));
}

/** Highest total wins; cash breaks ties. */
export function scoreGame(state: GameState): GameResult {
  const scores = scoreSeats(state.players, state.multiples);
  const best = scores.reduce((top, line) =>
    line.total > top.total || (line.total === top.total && line.cash > top.cash)
      ? line
      : top
  );
  const winners = scores
    .filter(line => line.total === best.total && line.cash === best.cash)
    .map(line => line.playerIndex);
  return { scores, winners };
}

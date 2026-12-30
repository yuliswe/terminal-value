import { P } from '#src/v3/data/params';
import {
  cashFlowOf,
  hasSide,
  interestDue,
  interestPerMarker,
  macroAdjusted,
  orderFee,
  skillHolder,
  skillIncome,
  traitIncome,
} from '#src/v3/rules';
import type { Holding, Seat, Table } from '#src/v3/types';

/** What a player's cash changes by at a fiscal settlement, one kind of cause each. */
export type IncomeKind =
  | 'cashFlow'
  | 'macro'
  | 'trait'
  | 'skill'
  | 'interest'
  | 'orders'
  | 'supply'
  | 'deposit'
  | 'tile';

/** One company's share of a part; `cardId` is null for what belongs to the player alone. */
export type IncomeLine = { cardId: string | null; amount: number };
export type IncomePart = { kind: IncomeKind; amount: number; lines: IncomeLine[] };
export type YearlyIncome = { total: number; parts: IncomePart[] };

/** Step 1 of the settlement: 1 for every 20 in hand, plus what 分红派 and 浮存金 add. */
export function depositInterestOf(table: Pick<Table, 'macro'>, seat: Seat): number {
  if (table.macro === 'infl' || hasSide(seat, 'CMP')) return 0;
  return (
    Math.floor(seat.cash / P.DEP) +
    (hasSide(seat, 'DVD') ? P.DVD_INT : 0) +
    (skillHolder(seat, 'float') ? 3 : 0)
  );
}

function sumOf(lines: IncomeLine[]): number {
  return lines.reduce((sum, line) => sum + line.amount, 0);
}

function part(kind: IncomeKind, lines: IncomeLine[]): IncomePart {
  const kept = lines.filter(line => line.amount !== 0);
  return { kind, amount: sumOf(kept), lines: kept };
}

/** A part made up company by company. */
function byCompany(
  kind: IncomeKind,
  seat: Seat,
  amountOf: (holding: Holding) => number
): IncomePart {
  return part(
    kind,
    seat.holdings.map(holding => ({
      cardId: holding.cardId,
      amount: amountOf(holding),
    }))
  );
}

/** Interest by company, then what the player's philosophy and skills take off the sum. */
function interestPart(table: Table, seat: Seat): IncomePart {
  const lines: IncomeLine[] = seat.holdings.map(holding => ({
    cardId: holding.cardId,
    amount: -holding.debt * interestPerMarker(table, seat, holding),
  }));
  const relief = -interestDue(table, seat) - sumOf(lines);
  return part('interest', [...lines, { cardId: null, amount: relief }]);
}

/** Orders other players have placed with this company. */
function customerOrders(table: Table, playerIndex: number, cardId: string): number {
  return table.players
    .flatMap(owner => owner.holdings)
    .flatMap(holding => Object.values(holding.orders))
    .filter(order => order.supplier === playerIndex && order.cardId === cardId)
    .length;
}

/**
 * What the player's cash changes by at this year's settlement as things stand: steps 1, 2,
 * 3 and 5. Reinvestments and what follows from them are the player's choice and left out.
 */
export function yearlyIncome(table: Table, playerIndex: number): YearlyIncome {
  const seat = table.players[playerIndex];
  const fee = orderFee(table, seat);
  const paid = P.OUT_FEE * (table.macro === 'supply' ? 2 : 1);
  const passive =
    hasSide(seat, 'PAS') && !seat.operatedThisYear ? P.PAS_CASH : 0;
  const parts = [
    byCompany('cashFlow', seat, holding => cashFlowOf(seat, holding)),
    byCompany('macro', seat, holding => {
      const cashFlow = cashFlowOf(seat, holding);
      return macroAdjusted(table, seat, holding, cashFlow) - cashFlow;
    }),
    byCompany('trait', seat, holding => traitIncome(table, playerIndex, holding)),
    byCompany('skill', seat, holding => skillIncome(table, seat, holding)),
    interestPart(table, seat),
    byCompany(
      'orders',
      seat,
      holding => -Object.keys(holding.orders).length * fee
    ),
    byCompany(
      'supply',
      seat,
      holding => customerOrders(table, playerIndex, holding.cardId) * paid
    ),
    part('deposit', [{ cardId: null, amount: depositInterestOf(table, seat) }]),
    part('tile', [{ cardId: null, amount: passive }]),
  ];
  return { total: parts.reduce((sum, each) => sum + each.amount, 0), parts };
}

import { companyNamed } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { newHolding } from '#src/v3/holding';
import type { Holding, MacroId, Seat, SideId, Table } from '#src/v3/types';

export function held(name: string, changes: Partial<Holding> = {}): Holding {
  return { ...newHolding(companyNamed(name).id), isNew: false, ...changes };
}

export function seatWith(
  holdings: Holding[],
  changes: Partial<Seat> = {}
): Seat {
  return {
    cash: 0,
    owed: 0,
    holdings,
    exits: 0,
    reorgs: 0,
    usedSlots: [],
    operatedThisYear: false,
    acquiredThisYear: false,
    issuedEquityThisYear: false,
    sides: [] as SideId[],
    milestones: [],
    ...changes,
  };
}

export function tableWith(
  players: Seat[],
  changes: Partial<Table> = {}
): Table {
  return {
    players,
    multiples: { ...P.BASE },
    bases: { ...P.BASE },
    rate: 0,
    macro: 'calm' as MacroId,
    taxCredit: false,
    regulation: false,
    year: 1,
    trigger: null,
    ...changes,
  };
}

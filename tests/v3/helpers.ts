import { companyNamed } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import type { Action } from '#src/v3/game';
import { newHolding } from '#src/v3/holding';
import { legalOptions } from '#src/v3/options';
import type { GameState } from '#src/v3/state';
import type { Holding, MacroId, Seat, SideId, Table } from '#src/v3/types';

/** The actions a player is offered, without what each says about taking it back. */
export function offeredActions(state: GameState): Action[] {
  return legalOptions(state).map(({ action: { final, ...action } }) => {
    void final;
    return action;
  });
}

export function held(name: string, changes: Partial<Holding> = {}): Holding {
  return { ...newHolding(companyNamed(name).id), isNew: false, ...changes };
}

export function seatWith(
  holdings: Holding[],
  changes: Partial<Seat> = {}
): Seat {
  return {
    cash: 0,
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
    ...changes,
  };
}

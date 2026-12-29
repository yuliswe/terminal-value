import { DRIVER_CARDS, companyOf } from '#src/v3/cards';
import { COMPANIES } from '#src/v3/data/companies';
import { MILESTONES } from '#src/v3/data/milestones';
import { P } from '#src/v3/data/params';
import { pooled } from '#src/v3/reports';
import { INDUSTRIES } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`Invariant broken: ${message}`);
}

function sameSet(seen: string[], all: string[], what: string): void {
  assert(seen.length === all.length, `${what}: ${seen.length} of ${all.length}`);
  assert(new Set(seen).size === all.length, `${what} appear twice`);
}

/** Things that must hold in every state the engine can reach. */
export function checkInvariants(state: GameState): void {
  const hands = state.players.flatMap(player => player.hand);
  const held = state.players.flatMap(player =>
    player.holdings.map(holding => holding.cardId)
  );
  const kept = state.pending.flatMap(decision =>
    decision.kind === 'keep' ? decision.options : []
  );
  const offered = state.pending.flatMap(decision =>
    decision.kind === 'founder' || decision.kind === 'reorgBuy'
      ? decision.options
      : []
  );
  const covered = state.reports.map(report => report.cardId);
  const companyIds = new Set(COMPANIES.map(card => card.id));
  sameSet(
    [
      ...state.companyDeck,
      ...state.companyDiscard,
      ...state.market.filter((id): id is string => id !== null),
      ...hands.filter(id => companyIds.has(id)),
      ...held,
      ...offered,
      ...covered.filter(id => companyIds.has(id)),
    ],
    COMPANIES.map(card => card.id),
    'company cards'
  );
  assert(DRIVER_CARDS.length === 46, 'there are 46 driver cards');
  assert(state.boxedReports.length === 9, 'nine reports stay in the box');
  sameSet(
    [
      ...state.driverDeck,
      ...state.driverDiscard,
      ...hands.filter(id => !companyIds.has(id)),
      ...kept,
      ...covered.filter(id => !companyIds.has(id)),
      ...state.settledReports,
      ...state.boxedReports,
    ],
    DRIVER_CARDS.map(card => card.id),
    'driver cards'
  );
  sameSet(
    [
      ...state.milestoneRow,
      ...state.milestoneDeck,
      ...state.milestoneDiscard,
      ...state.players.flatMap(player => player.milestones),
    ],
    MILESTONES.map(spec => spec.id),
    'milestones'
  );
  for (const industry of INDUSTRIES) {
    const multiple = state.multiples[industry];
    const base = state.bases[industry];
    assert(multiple >= P.MMIN && multiple <= P.MMAX, `${industry} multiple ${multiple}`);
    assert((multiple - P.MMIN) % P.MSTEP === 0, `${industry} multiple off the track`);
    assert(base >= P.BMIN && base <= P.BMAX, `${industry} baseline ${base}`);
  }
  for (const report of state.reports) {
    const money = pooled(report);
    assert(report.cells === Math.floor(money / P.CELL_CASH), 'cells do not match the money');
    assert(report.moved <= report.cells, 'the multiple moved further than the money');
    assert(state.phase === 'playing' && state.trigger === null, 'a report left open');
  }
  assert(
    new Set(state.reports.map(report => report.direction)).size === state.reports.length,
    'two reports of one direction'
  );
  const ordered: string[] = [];
  for (const player of state.players) {
    if (state.phase !== 'settlement')
      assert(player.cash >= 0, `${player.name} has ${player.cash} cash`);
    assert(player.owed >= 0, `${player.name} is owed money`);
    assert(player.holdings.length <= P.HOLD + 1, `${player.name} holds too many`);
    for (const holding of player.holdings) {
      assert(holding.debt >= 0 && holding.debt <= 3, 'debt markers out of range');
      assert(
        holding.pillMarkers >= 0 && holding.pillMarkers <= P.PILL_MAX,
        'pill markers out of range'
      );
      assert(holding.impairment >= 0, 'negative impairment');
      for (const [need, order] of Object.entries(holding.orders)) {
        const supplier = state.players[order.supplier];
        assert(supplier !== player, 'an order with yourself');
        assert(
          supplier.holdings.some(other => other.cardId === order.cardId),
          'an order with a company its supplier no longer owns'
        );
        assert(
          companyOf(order.cardId).provides.some(element => element === need),
          'an order for something the supplier does not provide'
        );
        ordered.push(order.cardId);
      }
    }
  }
  assert(new Set(ordered).size === ordered.length, 'a supplier with two orders');
  assert(state.milestoneRow.length <= P.MSR_ROW[state.players.length], 'row too long');
}

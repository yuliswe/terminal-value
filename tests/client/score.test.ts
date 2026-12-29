import { placeOf, scoreAbout, scoreRows } from '#src/client/v3/score/score';
import { turnChanges } from '#src/client/v3/score/turnChanges';
import { nextTurnStart } from '#src/client/v3/score/turnStart';
import { applyAction } from '#src/v3/game';
import type { GameState } from '#src/v3/state';
import { toView } from '#src/v3/view';
import { playRandomly } from '#tests/v3/playRandomly';
import {
  dealDriver,
  dealCompany,
  give,
  id,
  play,
  scenario,
  showMilestones,
  step,
  withSides,
} from '#tests/v3/scenario';

/** The rows of a player's score sheet, added up. */
function rowSum(state: GameState, playerIndex: number): number {
  const view = toView(state, null);
  const rows = scoreRows(view, view.scores[playerIndex]);
  return Object.values(rows).reduce((sum, value) => sum + value, 0);
}

describe('the score sheet', () => {
  it('has a row each for terminal value, dilution, debt, milestones and bonus', () => {
    const state = scenario(2);
    give(state, 0, '磐石软件', { diluted: true, debt: 1, age: 4 });
    withSides(state, 0, 'LONG');
    state.players[0].milestones = ['cow'];
    state.players[0].owed = 7;
    const view = toView(state, 0);
    const rows = scoreRows(view, view.scores[0]);
    expect(rows).toEqual({
      cash: 100,
      value: 63,
      dilution: -21,
      debt: -20,
      milestones: 25,
      bonus: 30,
      owed: -7,
      reorg: 0,
    });
    expect(rowSum(state, 0)).toBe(view.scores[0].total);
    expect(scoreAbout(view, view.scores[0]).state!.join('')).toContain('磐石软件');
  });

  it('puts what several pill markers cost in the dilution row', () => {
    const state = scenario(2);
    give(state, 0, '磐石软件', { pillMarkers: 2 });
    give(state, 0, '旧票据行', { diluted: true, pillMarkers: 1 });
    const view = toView(state, 0);
    expect(scoreRows(view, view.scores[0])).toMatchObject({
      value: 63 + 11,
      dilution: -42 - 11,
    });
    expect(rowSum(state, 0)).toBe(view.scores[0].total);
  });

  it.each([2, 3, 4])('adds up to the total after a game of %i', count => {
    const { state } = playRandomly(count, 40 + count);
    const view = toView(state, null);
    for (const line of view.scores)
      expect(rowSum(state, line.playerIndex)).toBe(line.total);
  });

  it('puts the player with more cash ahead on the same total', () => {
    const state = scenario(2, 100);
    give(state, 0, '磐石软件');
    state.players[1].cash = 163;
    const { scores } = toView(state, null);
    expect(scores[0].total).toBe(scores[1].total);
    expect(placeOf(scores, 1)).toBe(1);
    expect(placeOf(scores, 0)).toBe(2);
  });
});

describe('the scores a turn began with', () => {
  it('are kept through the turn and replaced by the next one', () => {
    const state = scenario(2);
    give(state, 0, '磐石软件');
    state.players[1].cash = 10;
    const begun = nextTurnStart(null, toView(state, 0));
    const sold = step(state, { kind: 'sell', cardId: id('磐石软件') });
    expect(nextTurnStart(begun, toView(sold, 0))).toBe(begun);
    const next = nextTurnStart(
      begun,
      toView(step(sold, { kind: 'endTurn' }), 0)
    );
    expect(next === begun).toBe(false);
    expect(next?.players[0].rows.value).toBe(0);
  });

  it('are unknown to a browser that joins in the middle of a turn', () => {
    const state = step(scenario(2), { kind: 'pass', slot: 'exit' });
    expect(nextTurnStart(null, toView(state, 0))).toBeNull();
  });

  it('survive a turn being taken back', () => {
    const start = play(
      scenario(2),
      { kind: 'pass', slot: 'exit' },
      { kind: 'endTurn' }
    );
    const begun = nextTurnStart(null, toView(start, 1));
    const passed = step(start, { kind: 'pass', slot: 'exit' });
    const back = applyAction(passed, 1, { kind: 'undo' });
    expect(nextTurnStart(begun, toView(back, 1))).toBe(begun);
  });
});

describe('what a turn has changed', () => {
  function begun(cash = 100) {
    const state = scenario(2, cash);
    give(state, 0, '磐石软件');
    return { state, start: nextTurnStart(null, toView(state, 0))! };
  }

  it('is nothing before the first move', () => {
    const { state, start } = begun();
    expect(turnChanges(toView(state, 0), 0, start)).toMatchObject({
      before: 163,
      rows: [],
      cashFlow: 0,
      interest: 0,
    });
  });

  it('includes the cash flow a move adds, which the score sheet has no row for', () => {
    const { state, start } = begun();
    const cardId = dealDriver(state, 0, 'margin');
    const target = id('磐石软件');
    const next = step(state, { kind: 'playDriver', cardId, target });
    const changes = turnChanges(toView(next, 0), 0, start);
    expect([changes.cashFlow, changes.interest]).toEqual([2, 0]);
    expect(changes.rows.map(({ row }) => row)).toEqual(['cash', 'value']);
  });

  it('includes the interest a new debt marker costs a year', () => {
    const { state, start } = begun();
    const next = step(state, { kind: 'issueDebt', cardId: id('磐石软件') });
    const changes = turnChanges(toView(next, 0), 0, start);
    // 1 and the risk of 磐石软件, which is 1.
    expect([changes.cashFlow, changes.interest]).toEqual([0, 2]);
    expect(changes.line.total).toBe(changes.before);
  });

  it('counts the milestone that is chosen, and only while it is', () => {
    const { state, start } = begun(300);
    showMilestones(state, 'capital');
    const view = toView(step(state, { kind: 'pass', slot: 'exit' }), 0);
    const taken = turnChanges(view, 0, start, 'capital');
    expect(taken.line.total).toBe(start.players[0].total + 25);
    expect(taken.rows).toEqual([{ row: 'milestones', change: 25 }]);
    const left = turnChanges(view, 0, start);
    expect(left.line.total).toBe(start.players[0].total);
    expect(left.rows).toEqual([]);
  });

  it('is what the score really becomes when the turn ends, also with the last milestone', () => {
    const { state } = begun(400);
    state.players[0].milestones = ['cow'];
    showMilestones(state, 'capital');
    dealCompany(state, 0, '天枢精机');
    const start = nextTurnStart(null, toView(state, 0))!;
    const bought = step(state, { kind: 'acquire', cardId: id('天枢精机') });
    const view = toView(bought, 0);
    for (const claim of ['capital', undefined] as const) {
      const ended = step(bought, { kind: 'endTurn', claim });
      expect(turnChanges(view, 0, start, claim).line.total).toBe(
        toView(ended, 0).scores[0].total
      );
    }
  });
});

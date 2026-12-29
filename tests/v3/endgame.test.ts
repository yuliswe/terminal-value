import { finalScores } from '#src/v3/game';
import { scoreOf } from '#src/v3/rules';
import {
  dealCompany,
  dealDriver,
  give,
  id,
  play,
  scenario,
  showMilestones,
  step,
} from '#tests/v3/scenario';

describe('milestones', () => {
  it('are taken at the end of your own turn, one a turn, when every condition holds', () => {
    const start = scenario(3, 230);
    showMilestones(start, 'capital', 'scale');
    const acted = step(start, { kind: 'pass', slot: 'research' });
    expect(() => step(acted, { kind: 'endTurn', claim: 'scale' })).toThrow('every condition');
    expect(() => step(acted, { kind: 'endTurn', claim: 'cow' })).toThrow('not on the table');
    const state = step(acted, { kind: 'endTurn', claim: 'capital' });
    expect(state.players[0].milestones).toEqual(['capital']);
    expect(state.milestoneRow).toHaveLength(2);
    expect(state.milestoneRow).not.toContain('capital');
    expect(state.milestoneRow[0]).toBe('scale');
    expect(scoreOf(state, 0).total).toBe(230 + 25);
    expect(state.trigger).toBeNull();
  });

  it('cannot be taken before acting, and need not be taken at all', () => {
    const start = scenario(2, 230);
    showMilestones(start, 'capital');
    expect(() => step(start, { kind: 'endTurn', claim: 'capital' })).toThrow('before ending');
    const state = play(start, { kind: 'pass', slot: 'research' }, { kind: 'endTurn' });
    expect(state.milestoneRow).toEqual(['capital']);
  });
});

describe('the end of the game', () => {
  function nearTheEnd() {
    const start = scenario(3, 230);
    showMilestones(start, 'capital', 'scale');
    start.milestoneDeck = start.milestoneDeck.filter(m => m !== 'cow' && m !== 'steady');
    start.players[0].milestones = ['cow', 'steady'];
    start.players[1].usedSlots = ['acquire'];
    return play(
      start,
      { kind: 'pass', slot: 'research' },
      { kind: 'endTurn', claim: 'capital' }
    );
  }

  it('is triggered by a player’s third milestone; everyone else gets one more action', () => {
    const state = nearTheEnd();
    expect(state.trigger).toBe(0);
    expect(state.turn?.playerIndex).toBe(1);
    expect(state.finalQueue).toEqual([2]);
    expect(state.phase).toBe('playing');
  });

  it('lets the last action reuse a slot and no longer moves the multiples', () => {
    const start = nearTheEnd();
    dealCompany(start, 1, '微光芯片');
    const bought = step(start, { kind: 'acquire', cardId: id('微光芯片') });
    expect(bought.multiples.T).toBe(9);
    expect(bought.players[1].usedSlots).toEqual(['acquire']);
    const last = step(bought, { kind: 'endTurn' });
    expect(last.turn?.playerIndex).toBe(2);
    const over = play(last, { kind: 'pass', slot: 'exit' }, { kind: 'endTurn' });
    expect(over.phase).toBe('finished');
    expect(over.year).toBe(1);
    // Bought in the year the end was triggered: scored at what was paid, less nothing.
    const line = scoreOf(over, 1);
    expect(line.companies[0]).toMatchObject({ atCost: true, value: 36 });
    expect(line.total).toBe(230 - 36 + 5 + 36);
    expect(finalScores(over)[0].playerIndex).toBe(0);
  });

  it('comes after the second milestone with two players', () => {
    const start = scenario(2, 230);
    showMilestones(start, 'capital');
    start.milestoneDeck = start.milestoneDeck.filter(m => m !== 'cow');
    start.players[0].milestones = ['cow'];
    const state = play(
      start,
      { kind: 'pass', slot: 'research' },
      { kind: 'endTurn', claim: 'capital' }
    );
    expect(state.trigger).toBe(0);
    expect(state.finalQueue).toEqual([]);
    const over = play(state, { kind: 'pass', slot: 'research' }, { kind: 'endTurn' });
    expect(over.phase).toBe('finished');
  });

  it('takes what is still owed off the score when a player ends the game', () => {
    const start = nearTheEnd();
    give(start, 1, '白桦林场', { debt: 1 });
    start.players[1].cash = 3;
    const state = step(start, { kind: 'liquidate', cardId: id('白桦林场') });
    expect(scoreOf(state, 1).total).toBe(-3);
  });

  it('still lets the player who ended the game bid and answer a takeover', () => {
    const start = nearTheEnd();
    give(start, 0, '磐石软件');
    dealDriver(start, 1, 'raid');
    start.multiples.T = 7;
    start.players[1].cash = 300;
    const asked = step(start, {
      kind: 'hostile',
      owner: 0,
      cardId: id('磐石软件'),
      offer: 66,
    });
    expect(asked.pending[0]).toMatchObject({ kind: 'takeover', playerIndex: 0 });
    const state = step(asked, { kind: 'takeover', accept: true });
    expect(state.players[1].holdings).toHaveLength(1);
  });
});

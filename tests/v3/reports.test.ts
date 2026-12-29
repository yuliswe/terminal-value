import { DRIVER_CARDS, REPORT_CARDS, reportCardId } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { applyAction, awaitedPlayer } from '#src/v3/game';
import type { Action } from '#src/v3/game';
import { legalOptions } from '#src/v3/options';
import { scoreOf } from '#src/v3/rules';
import { createGame } from '#src/v3/setup';
import type { GameState } from '#src/v3/state';
import type { Industry, ReportDirection } from '#src/v3/types';
import { toView } from '#src/v3/view';
import {
  dealCompany,
  dealDriver,
  give,
  id,
  passToSettlement,
  play,
  scenario,
  sellToBank,
  showMilestones,
  step,
} from '#tests/v3/scenario';

/** Puts a report into a hand wherever it was: in the deck or in the box. */
function dealReport(
  state: GameState,
  playerIndex: number,
  industry: Industry,
  direction: ReportDirection
): string {
  const wanted = reportCardId(industry, direction);
  if (state.boxedReports.includes(wanted)) {
    const other = state.driverDeck.find(card => /^d-(short|long)/.test(card))!;
    state.boxedReports = state.boxedReports.map(card => (card === wanted ? other : card));
    state.driverDeck = state.driverDeck.filter(card => card !== other);
  }
  state.driverDeck = state.driverDeck.filter(card => card !== wanted);
  state.players[playerIndex].hand.push(wanted);
  return wanted;
}

const open = (
  cardId: string,
  changes: Partial<Extract<Action, { kind: 'openReport' }>> = {}
): Action => ({
  kind: 'openReport',
  cardId,
  industry: 'T',
  direction: 'short',
  stake: 12,
  ...changes,
});
const follow = (amount: number | null): Action => ({ kind: 'follow', amount });
const cash = (state: GameState): number[] => state.players.map(player => player.cash);

/** Player 1 opens on tech, with the real report or not, and the others answer. */
function opened(
  players: number,
  real: boolean,
  answers: (number | null)[],
  changes: Partial<Extract<Action, { kind: 'openReport' }>> = {}
): GameState {
  const start = scenario(players);
  const direction = changes.direction ?? 'short';
  const card = real
    ? dealReport(start, 0, 'T', direction)
    : dealDriver(start, 0, 'margin');
  return play(start, open(card, changes), ...answers.map(follow));
}

/** Ends the year with passes, in a year without a tile to choose. */
function revealed(state: GameState): GameState {
  return passToSettlement({ ...state, year: 2 });
}

/** What the reveal alone left everybody with; step 1 pays 1 for every 20 on top. */
function withInterest(amounts: number[]): number[] {
  return amounts.map(amount => amount + Math.floor(amount / P.DEP));
}

describe('the report cards', () => {
  it('are twelve, of which three are shuffled into a driver deck of 37', () => {
    expect(REPORT_CARDS).toHaveLength(12);
    expect(new Set(REPORT_CARDS.map(card => `${card.type}${card.industry}`)).size).toBe(12);
    const players = [1, 2, 3].map(n => ({ id: `${n}`, name: `${n}`, isBot: false }));
    const inPlay = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const state = createGame({ players, seed });
      const cards = [...state.driverDeck, ...state.players.flatMap(player => player.hand)];
      expect(cards).toHaveLength(37);
      expect(state.boxedReports).toHaveLength(9);
      const reports = cards.filter(card => REPORT_CARDS.some(report => report.id === card));
      expect(reports).toHaveLength(3);
      expect([...cards, ...state.boxedReports].sort()).toEqual(
        DRIVER_CARDS.map(card => card.id).sort()
      );
      for (const report of reports) inPlay.add(report);
    }
    expect(inPlay.size).toBeGreaterThan(8);
  });

  it('cannot be played in an operate action', () => {
    const start = scenario();
    const card = dealReport(start, 0, 'T', 'short');
    give(start, 0, '磐石软件');
    expect(() =>
      step(start, { kind: 'playDriver', cardId: card, target: id('磐石软件') })
    ).toThrow('not played in an operate action');
  });
});

describe('opening a report', () => {
  it('takes the research slot, a card and the stake, and draws nothing', () => {
    const start = scenario(3);
    const card = dealDriver(start, 0, 'margin');
    give(start, 0, '金石信托');
    const deck = start.driverDeck.length;
    const state = step(start, open(card, { stake: 8 }));
    expect(state.players[0]).toMatchObject({ hand: [], cash: 92, usedSlots: ['research'] });
    expect(state.driverDeck).toHaveLength(deck);
    expect(state.turn).toMatchObject({ slot: 'research', closed: true });
    expect(state.reports[0]).toMatchObject({
      opener: 0,
      cardId: card,
      stakes: [{ playerIndex: 0, amount: 8 }],
      cells: 0,
      moved: 0,
    });
    expect(state.pending[0]).toMatchObject({ kind: 'follow', playerIndex: 1, queue: [2] });
    // Not a played driver card: 被动派 pays nothing more, and the money is not in the score.
    expect(scoreOf(state, 0).cash).toBe(92);
  });

  it('takes any card, a company too, and only from your hand', () => {
    const start = scenario();
    const company = dealCompany(start, 0, '磐石软件');
    expect(step(start, open(company)).reports[0].cardId).toBe(company);
    expect(() => step(start, open('d-margin-1'))).toThrow('not in your hand');
  });

  it('wants your turn, a free research slot and a stake you can pay', () => {
    const start = scenario();
    const card = dealDriver(start, 0, 'margin');
    expect(() => applyAction(start, 1, open(card))).toThrow('Not your turn');
    expect(() => step(start, open(card, { stake: 5 }))).toThrow('4, 8 or 12');
    start.players[0].cash = 11;
    expect(() => step(start, open(card))).toThrow('Not enough cash');
    expect(step(start, open(card, { stake: 8 })).players[0].cash).toBe(3);
    start.players[0].usedSlots = ['research'];
    expect(() => step(start, open(card, { stake: 4 }))).toThrow('already used');
    const acted = step(scenario(), { kind: 'pass', slot: 'exit' });
    acted.players[0].hand = [card];
    expect(() => step(acted, open(card))).toThrow('already taken your action');
  });

  it('refuses made-up industries and directions', () => {
    const start = scenario();
    const card = dealDriver(start, 0, 'margin');
    expect(() => step(start, open(card, { industry: 'Z' as Industry }))).toThrow('industry');
    expect(() =>
      step(start, open(card, { direction: 'up' as ReportDirection }))
    ).toThrow('direction');
  });

  it('is refused at the end of the track, in that direction only', () => {
    const start = scenario();
    const card = dealDriver(start, 0, 'margin');
    start.multiples.T = 3;
    expect(() => step(start, open(card))).toThrow('end of its track');
    expect(step(start, open(card, { direction: 'long' })).multiples.T).toBe(5);
    start.multiples.T = 13;
    expect(() => step(start, open(card, { direction: 'long' }))).toThrow('end of its track');
  });

  it('happens once a year in each direction, whoever does it', () => {
    const state = opened(2, false, [null]);
    const next = step(state, { kind: 'endTurn' });
    const card = dealDriver(next, 1, 'margin');
    expect(() => step(next, open(card, { industry: 'R' }))).toThrow('has been opened');
    const both = step(next, open(card, { direction: 'long' }));
    expect(both.reports.map(report => report.direction)).toEqual(['short', 'long']);
    const later = revealed(play(both, follow(null), { kind: 'endTurn' }));
    expect(later.reports).toEqual([]);
  });

  it('lists exactly the openings the rules allow', () => {
    const start = scenario();
    dealDriver(start, 0, 'margin');
    dealCompany(start, 0, '磐石软件');
    start.players[0].cash = 9;
    start.multiples.T = 3;
    start.multiples.H = 13;
    const options = legalOptions(start).filter(({ action }) => action.kind === 'openReport');
    // Two cards, two stakes, and twelve claims less the two at an end of the track.
    expect(options).toHaveLength(2 * 2 * (12 - 2));
    for (const option of options) expect(option.next.reports).toHaveLength(1);
    const used = structuredClone(start);
    used.players[0].usedSlots = ['research'];
    expect(legalOptions(used).some(({ action }) => action.kind === 'openReport')).toBe(false);
  });

  it('cannot be taken back, whether or not anybody could follow', () => {
    const start = scenario();
    const card = dealDriver(start, 0, 'margin');
    start.checkpoint = JSON.stringify(start);
    start.players[1].cash = 3;
    const alone = step(start, open(card));
    expect(alone.pending).toEqual([]);
    expect([alone.canUndo, alone.canRestart]).toEqual([false, false]);
    start.players[1].cash = 4;
    const answered = play(start, open(card), follow(null));
    expect([answered.canUndo, answered.canRestart]).toEqual([false, false]);
  });
});

describe('following a report', () => {
  it('asks clockwise, once each, and passes over who cannot pay 4', () => {
    const start = scenario(4);
    const card = dealDriver(start, 0, 'margin');
    start.players[1].cash = 3;
    start.players[2].cash = 7;
    const asked = step(start, open(card));
    expect(asked.pending[0]).toMatchObject({ playerIndex: 2, queue: [3] });
    expect(legalOptions(asked).map(({ action }) => action)).toEqual([follow(null), follow(4)]);
    expect(() => step(asked, follow(8))).toThrow('Not enough cash');
    expect(() => step(asked, follow(6))).toThrow('4, 8 or 12');
    const state = play(asked, follow(4), follow(null));
    expect(cash(state)).toEqual([88, 3, 3, 100]);
    expect(state.pending).toEqual([]);
    expect(state.turn?.playerIndex).toBe(0);
    expect(state.players[2].usedSlots).toEqual([]);
  });

  it('pools the money: every full 12 moves a cell at once', () => {
    const start = scenario(4);
    const card = dealDriver(start, 0, 'margin');
    const at = (state: GameState) => [state.reports[0].cells, state.multiples.T];
    const one = step(start, open(card, { stake: 8 }));
    expect(at(one)).toEqual([0, 9]);
    const two = step(one, follow(4));
    expect(at(two)).toEqual([1, 7]);
    const three = step(two, follow(8));
    expect(at(three)).toEqual([1, 7]);
    const four = step(three, follow(4));
    expect(at(four)).toEqual([2, 5]);
  });

  it('stops at the end of the track and keeps both counts', () => {
    const start = scenario(4);
    const card = dealDriver(start, 0, 'margin');
    start.multiples.T = 11;
    const state = play(start, open(card, { direction: 'long' }), follow(12), follow(12), follow(12));
    expect(state.multiples.T).toBe(13);
    expect(state.reports[0]).toMatchObject({ cells: 4, moved: 1 });
  });
});

describe('the reveal at year end', () => {
  const real: [players: number, answers: number[], after: number[]][] = [
    [2, [], [100 - 12 + 24, 100]],
    [2, [12], [88 + 36, 88 + 24]],
    [3, [4, 12], [88 + 48, 96 + 12, 88 + 36]],
    [4, [12, 12, 12], [88 + 60, 88 + 48, 88 + 48, 88 + 48]],
  ];
  for (const [players, answers, after] of real)
    it(`pays everyone on a real report by the head count: ${players} players, ${answers.join()}`, () => {
      const all = Array.from({ length: players - 1 }, (_, i) => answers[i] ?? null);
      const state = revealed(opened(players, true, all));
      expect(cash(state)).toEqual(withInterest(after));
      expect(state.settledReports).toEqual(['d-short-T']);
      expect([...state.driverDeck, ...state.driverDiscard, ...state.players[0].hand]).not.toContain('d-short-T');
    });

  const fake: typeof real = [
    [3, [], [100 - 6, 100, 100]],
    [3, [8], [88 + 6 + 4, 96, 100]],
    [3, [4, 12], [88 + 6 + 2 + 6, 98, 94]],
    [4, [12, 12, 12], [88 + 6 + 18, 94, 94, 94]],
  ];
  for (const [players, answers, after] of fake)
    it(`gives half back on a fake, the followers’ other half to the opener: ${players} players, ${answers.join()}`, () => {
      const all = Array.from({ length: players - 1 }, (_, i) => answers[i] ?? null);
      const state = revealed(opened(players, false, all));
      expect(cash(state)).toEqual(withInterest(after));
      expect(state.settledReports).toEqual([]);
      expect(state.players[0].hand.some(card => card.startsWith('d-margin'))).toBe(true);
    });

  it('costs the opener of a fake only a quarter with two players', () => {
    const lost = P.STAKES.map(stake => 100 - cashBeforeInterest(opened(2, false, [null], { stake }))[0]);
    expect(lost).toEqual([1, 2, 3]);
    expect(cashBeforeInterest(opened(2, false, [12]))).toEqual([100 - 3 + 6, 94]);
  });

  it('moves two more cells for a real one and walks a fake back', () => {
    // Mean reversion then brings either a cell towards the baseline of 9.
    expect(textOf(opened(2, true, [12], { direction: 'long' }))).toContain('倍数已经到头，不再走');
    expect(textOf(opened(3, true, [null, null]))).toContain('科技倍数再降 2 格');
    expect(revealed(opened(3, true, [null, null])).multiples.T).toBe(5);
    expect(textOf(opened(3, false, [12, 12]))).toContain('科技倍数回升 3 格');
    expect(revealed(opened(3, false, [12, 12])).multiples.T).toBe(9);
  });

  it('walks a fake back by its own cells, whatever moved the multiple in between', () => {
    const state = opened(2, false, [12]);
    expect(state.multiples.T).toBe(5);
    state.multiples.T = 11;
    expect(textOf(state)).toContain('科技倍数回升 1 格');
    expect(revealed(state).multiples.T).toBe(11);
  });

  it('counts a report on another industry or in the other direction as a fake', () => {
    const start = scenario(2);
    const card = dealReport(start, 0, 'T', 'short');
    const wrong = [open(card, { industry: 'H' }), open(card, { direction: 'long' })];
    for (const action of wrong) {
      const state = revealed(play(start, action, follow(null)));
      expect(state.players[0].hand).toEqual([card]);
      expect(state.settledReports).toEqual([]);
    }
  });

  it('settles one report in full before the next, in the order they were opened', () => {
    const start = scenario(2);
    const card = dealReport(start, 0, 'T', 'short');
    start.multiples.T = 5;
    const first = play(start, open(card), follow(null), { kind: 'endTurn' });
    expect(first.multiples.T).toBe(3);
    const other = dealDriver(first, 1, 'margin');
    const both = play(first, open(other, { direction: 'long' }), follow(null), { kind: 'endTurn' });
    expect(both.multiples.T).toBe(5);
    // The real short takes it to 3 and stops; only then does the fake walk down, from 3 to 3.
    const state = revealed(both);
    const lines = state.log.filter(entry => entry.text.startsWith('翻开')).map(entry => entry.text);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('翻开 玩家1 的牌：真的科技做空报告。科技倍数再降 1 格。玩家1 收 24。');
    expect(lines[1]).toContain('翻开 玩家2 的牌：假的，是提升利润率。玩家2 退回 9。');
    expect(state.multiples.T).toBe(5);
  });

  it('writes who was cheated of what, before step 1 of the settlement', () => {
    const state = revealed(opened(3, false, [12, null]));
    const at = state.log.findIndex(entry => entry.text.startsWith('翻开'));
    expect(state.log[at]).toMatchObject({
      kind: 'settlement',
      text: '翻开 玩家1 的牌：假的，是提升利润率。科技倍数回升 2 格。玩家2 被骗走 6；玩家1 退回 6，收下 6。',
    });
    expect(state.log[at + 1].text).toContain('存款利息');
  });

  it('returns the card before the hand limit is checked', () => {
    const state = opened(2, false, [null]);
    state.players[0].hand = state.driverDeck.splice(-6);
    expect(revealed(state).pending[0]).toMatchObject({ kind: 'discard', count: 1 });
  });
});

function textOf(state: GameState): string {
  return revealed(state).log.find(entry => entry.text.startsWith('翻开'))?.text ?? '';
}

/** Cash after the reveal, with the year's interest taken off again. */
function cashBeforeInterest(state: GameState): number[] {
  const after = revealed(state);
  const interest = after.players.map((_, index) =>
    after.log
      .filter(entry => entry.playerIndex === index)
      .reduce((sum, { text }) => sum + Number(/存款利息 \+(\d+)/.exec(text)?.[1] ?? 0), 0)
  );
  return after.players.map((player, index) => player.cash - interest[index]);
}

describe('the reveal when the end is triggered', () => {
  function triggered(real: boolean): GameState {
    const start = scenario(3, 260);
    showMilestones(start, 'capital', 'scale');
    start.milestoneDeck = start.milestoneDeck.filter(m => m !== 'cow' && m !== 'steady');
    start.players[1].milestones = ['cow', 'steady'];
    give(start, 2, '磐石软件');
    const card = real ? dealReport(start, 0, 'T', 'short') : dealDriver(start, 0, 'margin');
    return play(
      start,
      open(card),
      follow(null),
      follow(12),
      { kind: 'endTurn' },
      { kind: 'pass', slot: 'exit' },
      { kind: 'endTurn', claim: 'capital' }
    );
  }

  it('comes at once and still moves the multiple', () => {
    const state = triggered(true);
    expect(state.trigger).toBe(1);
    expect(state.reports).toEqual([]);
    // Two cells for the money, one more before the end of the track.
    expect(state.multiples.T).toBe(3);
    expect(cash(state)).toEqual([260 - 12 + 36, 260, 260 - 12 + 24]);
    expect(triggered(false).multiples.T).toBe(9);
  });

  it('leaves last actions that move nothing and cannot open a report', () => {
    const state = triggered(false);
    expect(state.turn?.playerIndex).toBe(2);
    const card = dealDriver(state, 2, 'margin');
    expect(() => step(state, open(card))).toThrow('last action');
    expect(legalOptions(state).some(({ action }) => action.kind === 'openReport')).toBe(false);
    expect(sellToBank(state, id('磐石软件')).multiples.T).toBe(9);
  });
});

describe('what everybody sees of a report', () => {
  it('is the claim and the money, but the card only for its opener', () => {
    const state = opened(3, true, [12, null]);
    const shown = [0, 1, 2, null].map(viewer => toView(state, viewer).reports[0]);
    expect(shown.map(report => report.cardId)).toEqual(['d-short-T', null, null, null]);
    expect(shown[1]).toMatchObject({ opener: 0, industry: 'T', direction: 'short', moved: 2 });
    expect(shown[1].stakes).toHaveLength(2);
    expect(toView(state, 1).players[0]).toMatchObject({ cash: 88, handCount: 0 });
  });

  it('never names a boxed report, a discarded driver card or a card in another hand', () => {
    const state = opened(3, false, [null, null], { industry: 'R' });
    state.driverDiscard = state.driverDeck.splice(-5);
    for (const viewer of [1, 2, null]) {
      const view = toView(state, viewer);
      const text = JSON.stringify(view);
      const hidden = [
        ...state.boxedReports,
        ...state.driverDiscard,
        ...state.driverDeck,
        ...state.reports.map(report => report.cardId),
      ];
      for (const card of hidden) expect(text).not.toContain(card);
      expect(view.driverDiscardCount).toBe(5);
      for (const key of ['boxedReports', 'driverDiscard']) expect(view).not.toHaveProperty(key);
    }
  });

  it('is asked of the followers in the view as options', () => {
    const start = scenario(2);
    const asked = step(start, open(dealDriver(start, 0, 'margin')));
    expect(awaitedPlayer(asked)).toBe(1);
    expect(toView(asked, 1).options).toHaveLength(4);
    expect(toView(asked, 0).options).toEqual([]);
  });
});

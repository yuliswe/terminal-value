import { companyOf } from '#src/v3/cards';
import { COMPANIES } from '#src/v3/data/companies';
import type { Action } from '#src/v3/game';
import { legalOptions } from '#src/v3/options';
import { mayAcquire, scoreOf } from '#src/v3/rules';
import { founderPrice } from '#src/v3/setup';
import type { GameState } from '#src/v3/state';
import { toView } from '#src/v3/view';
import {
  dealCompany,
  dealDriver,
  give,
  id,
  play,
  scenario,
  showInMarket,
  step,
  withSides,
} from '#tests/v3/scenario';
import { checkInvariants } from '#tests/v3/invariants';

const reorganize: Action = { kind: 'reorganize' };
const buy = (cardId: string): Action => ({ kind: 'reorgBuy', cardId });

const allowed = (state: GameState): boolean =>
  legalOptions(state).some(({ action }) => action.kind === 'reorganize');

function turnedUp(state: GameState): string[] {
  const [decision] = state.pending;
  if (decision?.kind !== 'reorgBuy') throw new Error('expected cards to buy');
  return decision.options;
}

/** Leaves only these companies in the deck, the last one on top; the rest is out of reach. */
function stack(state: GameState, ...names: string[]): void {
  const ids = names.map(id);
  state.companyDiscard = [];
  state.companyDeck = ids;
}

describe('when a player may reorganize', () => {
  it('is without a company and with 90 cash or less', () => {
    const state = scenario(2, 90);
    showInMarket(state, 0, '沃土化肥');
    expect(allowed(state)).toBe(true);
    give(state, 0, '磐石软件');
    expect(allowed(state)).toBe(false);
    expect(() => step(state, reorganize)).toThrow('still have companies');
  });

  it('is with more only when nothing in the market or in hand can be paid for', () => {
    const state = scenario(2, 100);
    expect(allowed(state)).toBe(true);
    showInMarket(state, 0, '长青乳业');
    state.multiples.C = 9;
    // 13 × 9 = 117.
    expect(allowed(state)).toBe(true);
    const inMarket = structuredClone(state);
    showInMarket(inMarket, 1, '沃土化肥');
    expect(allowed(inMarket)).toBe(false);
    expect(() => step(inMarket, reorganize)).toThrow('still afford');
    dealCompany(state, 0, '沃土化肥');
    expect(allowed(state)).toBe(false);
  });

  it('counts a discount of your philosophy but not one that needs a card', () => {
    const state = scenario(2, 110);
    showInMarket(state, 0, '长青乳业');
    state.multiples.C = 9;
    dealDriver(state, 0, 'illiq');
    expect(allowed(state)).toBe(true);
    withSides(state, 0, 'V');
    // 117 less 8 for a mature company.
    expect(allowed(state)).toBe(false);
  });

  it('counts a company your philosophy forbids as one you cannot afford', () => {
    const state = scenario(2, 100);
    showInMarket(state, 0, '沃土化肥');
    expect(allowed(state)).toBe(false);
    withSides(state, 0, 'G');
    expect(allowed(state)).toBe(true);
  });

  it('counts your own money on reports as cash', () => {
    const state = scenario(2, 100);
    showInMarket(state, 0, '沃土化肥');
    const card = dealDriver(state, 0, 'margin');
    const opened = play(
      state,
      { kind: 'openReport', cardId: card, industry: 'T', direction: 'long', stake: 12 },
      { kind: 'follow', amount: 12 },
      { kind: 'endTurn' },
      { kind: 'pass', slot: 'exit' },
      { kind: 'endTurn' }
    );
    expect(opened.players[0].cash).toBe(88);
    expect(allowed(opened)).toBe(false);
    opened.players[0].cash = 78;
    expect(allowed(opened)).toBe(true);
  });

  it('is neither after acting nor in the last action', () => {
    const state = scenario(2, 50);
    const acted = step(state, { kind: 'pass', slot: 'exit' });
    expect(() => step(acted, reorganize)).toThrow('already taken your action');
    state.trigger = 1;
    expect(allowed(state)).toBe(false);
    expect(() => step(state, reorganize)).toThrow('last action');
  });
});

describe('what a reorganization does', () => {
  it('puts the disc on 收购, or on the first free slot, without counting as that action', () => {
    const state = scenario(2, 50);
    expect(step(state, reorganize).players[0]).toMatchObject({
      usedSlots: ['acquire'],
      acquiredThisYear: false,
    });
    state.players[0].usedSlots = ['acquire', 'research'];
    expect(step(state, reorganize).players[0]).toMatchObject({
      usedSlots: ['acquire', 'research', 'operate'],
      operatedThisYear: false,
    });
  });

  it('discards the hand, tops up to 90, sells one of two cards and draws four', () => {
    const state = scenario(2, 30);
    const company = dealCompany(state, 0, '磐石软件');
    const driver = dealDriver(state, 0, 'margin');
    const asked = step(state, reorganize);
    expect(asked.players[0]).toMatchObject({ hand: [], cash: 90, reorgs: 0 });
    expect(asked.companyDiscard).toContain(company);
    expect(asked.driverDiscard).toEqual([driver]);
    const [first, second] = turnedUp(asked);
    checkInvariants(asked);
    const multiples = { ...asked.multiples };
    const price = founderPrice(asked, first);
    const after = step(asked, buy(first));
    expect(after.players[0].cash).toBe(90 - price);
    expect(after.players[0].holdings).toHaveLength(1);
    expect(after.players[0].holdings[0]).toMatchObject({
      cardId: first,
      isNew: true,
      age: 0,
      paid: price,
      pricePaid: price,
    });
    expect(after.multiples).toEqual(multiples);
    expect(after.companyDiscard).toContain(second);
    expect(after.players[0].hand).toHaveLength(4);
    expect(after.players[0].reorgs).toBe(1);
    expect(after.pending).toEqual([]);
    expect(step(after, { kind: 'endTurn' }).turn?.playerIndex).toBe(1);
    checkInvariants(after);
  });

  it('leaves cash above 90 alone and shows the companies in hand then', () => {
    const shown = (state: GameState) =>
      step(state, reorganize).log.some(entry => entry.text === '亮出手牌里的公司：长青乳业');
    const rich = scenario(2, 100);
    dealCompany(rich, 0, '长青乳业');
    rich.multiples.C = 9;
    expect(step(rich, reorganize).players[0].cash).toBe(100);
    expect(shown(rich)).toBe(true);
    rich.players[0].cash = 60;
    expect(shown(rich)).toBe(false);
  });

  it('takes money on reports off the top-up, and leaves the report where it is', () => {
    const state = scenario(2, 50);
    const card = dealDriver(state, 0, 'margin');
    const begun = play(
      state,
      { kind: 'openReport', cardId: card, industry: 'R', direction: 'short', stake: 12 },
      { kind: 'follow', amount: null },
      { kind: 'endTurn' },
      { kind: 'pass', slot: 'exit' },
      { kind: 'endTurn' }
    );
    const asked = step(begun, reorganize);
    expect(asked.players[0].cash).toBe(78);
    expect(asked.reports).toEqual(begun.reports);
    expect(asked.reports[0].cardId).toBe(card);
  });

  it('turns cards up until two can be paid for, passing over forbidden ones', () => {
    const state = scenario(2, 50);
    state.multiples.C = 13;
    withSides(state, 0, 'G');
    // From the top: too dear, forbidden, fine, too dear, fine; the last is not reached.
    stack(state, '天平器械', '精工轴承', '长青乳业', '微光芯片', '沃土化肥', '长青乳业');
    const [first, second] = turnedUp(step(state, reorganize));
    expect([companyOf(first).name, companyOf(second).name]).toEqual(['微光芯片', '精工轴承']);
  });

  it('makes do with one card, or none, when the deck and discards run out', () => {
    const one = scenario(2, 50);
    one.multiples.C = 13;
    stack(one, '长青乳业', '微光芯片');
    const asked = step(one, reorganize);
    expect(turnedUp(asked)).toEqual([id('微光芯片')]);
    expect(asked.companyDiscard).toEqual([id('长青乳业')]);

    const none = scenario(2, 50);
    none.multiples.C = 13;
    stack(none, '长青乳业');
    const over = step(none, reorganize);
    expect(over.pending).toEqual([]);
    expect(over.players[0]).toMatchObject({ holdings: [], reorgs: 1, cash: 90 });
    expect(over.players[0].hand).toHaveLength(4);
  });

  it('gives no discount, fires no effect and places patents like a founder company', () => {
    const state = scenario(2, 50);
    withSides(state, 0, 'V');
    stack(state, '磐石软件', '天平器械');
    const asked = step(state, reorganize);
    expect(() => step(asked, buy(id('黑石煤业')))).toThrow('turned up');
    const pharma = step(asked, buy(id('天平器械')));
    expect(pharma.players[0]).toMatchObject({ cash: 90 - 36 });
    expect(pharma.players[0].holdings[0].patents).toBe(3);
    // 磐石软件 would draw two cards when bought from hand.
    expect(step(asked, buy(id('磐石软件'))).players[0].hand).toHaveLength(4);
  });

  it('keeps milestones, exits, tiles and owed money', () => {
    const state = scenario(2, 50);
    Object.assign(state.players[0], { milestones: ['cow'], exits: 3, owed: 7 });
    withSides(state, 0, 'V');
    expect(step(state, reorganize).players[0]).toMatchObject({
      milestones: ['cow'],
      exits: 3,
      owed: 7,
      sides: ['V'],
    });
  });

  it('cannot be taken back', () => {
    const state = scenario(2, 50);
    state.checkpoint = JSON.stringify(state);
    stack(state);
    state.driverDeck = [];
    // Not a single card drawn, and still final.
    const over = step(state, reorganize);
    expect([over.pending.length, over.canUndo, over.canRestart]).toEqual([0, false, false]);
  });

  it('costs 30 points each time, in the live score too', () => {
    const state = scenario(2, 50);
    const [card] = turnedUp(step(state, reorganize));
    const once = play(state, reorganize, buy(card));
    const line = scoreOf(once, 0);
    expect(line.reorgPenalty).toBe(30);
    expect(line.total).toBe(line.cash + line.companies[0].value - 30);
    expect(toView(once, 1).scores[0].total).toBe(line.total);
    const again = structuredClone(state);
    again.players[0].reorgs = 1;
    expect(scoreOf(play(again, reorganize, buy(card)), 0).reorgPenalty).toBe(60);
  });

  it('shows everyone the cards turned up, and only the buyer the four cards drawn', () => {
    const asked = step(scenario(2, 50), reorganize);
    expect(toView(asked, 1).pending).toEqual(asked.pending);
    expect(toView(asked, 0).options).toHaveLength(2);
    const after = step(asked, buy(turnedUp(asked)[0]));
    expect(toView(after, 1).players[0]).toMatchObject({ hand: [], handCount: 4, reorgs: 1 });
  });
});

describe('the cards a reorganization turns up', () => {
  it('can always be paid for and are always allowed', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const state = scenario(2, 20 + seed);
      state.rng = seed;
      if (seed % 2) withSides(state, 0, 'MOM');
      state.companyDeck = [...state.companyDeck.slice(seed), ...state.companyDeck.slice(0, seed)];
      const asked = step(state, reorganize);
      for (const cardId of turnedUp(asked)) {
        expect(founderPrice(asked, cardId)).toBeLessThanOrEqual(asked.players[0].cash);
        expect(mayAcquire(asked, asked.players[0], companyOf(cardId))).toBe(true);
      }
    }
    expect(COMPANIES).toHaveLength(72);
  });
});

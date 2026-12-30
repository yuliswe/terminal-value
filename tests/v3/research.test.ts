import {
  give,
  play,
  scenario,
  settle,
  showInMarket,
  step,
} from '#tests/v3/scenario';

describe('research', () => {
  it('takes a market card unopposed and draws one driver card', () => {
    const start = scenario(3);
    const cardId = showInMarket(start, 0, '磐石软件');
    const state = play(
      start,
      { kind: 'researchMarket', marketIndex: 0 },
      { kind: 'bid', amount: null },
      { kind: 'bid', amount: null }
    );
    expect(state.players[0].hand).toContain(cardId);
    expect(state.players[0].hand).toHaveLength(2);
    expect(state.market[0]).not.toBe(cardId);
    expect(state.market[0]).not.toBeNull();
    expect(state.players[0].usedSlots).toEqual(['research']);
  });

  it('asks the other players clockwise and wants each bid at least 5 above the last', () => {
    const start = scenario(3);
    showInMarket(start, 1, '磐石软件');
    const asked = step(start, { kind: 'researchMarket', marketIndex: 1 });
    expect(asked.pending[0]).toMatchObject({ kind: 'bid', playerIndex: 1 });
    expect(() => step(asked, { kind: 'bid', amount: 9 })).toThrow('at least');
    const first = step(asked, { kind: 'bid', amount: 12 });
    expect(first.pending[0]).toMatchObject({ kind: 'bid', playerIndex: 2 });
    expect(() => step(first, { kind: 'bid', amount: 12 })).toThrow('higher');
    expect(() => step(first, { kind: 'bid', amount: 16 })).toThrow('by at least 5');
    const second = step(first, { kind: 'bid', amount: 17 });
    expect(second.pending[0]).toMatchObject({
      kind: 'answerBid',
      playerIndex: 0,
      bidder: 2,
      amount: 17,
    });
  });

  it('lets the researcher match the bid to the bank and keep the card', () => {
    const start = scenario(2);
    const cardId = showInMarket(start, 0, '磐石软件');
    const state = play(
      start,
      { kind: 'researchMarket', marketIndex: 0 },
      { kind: 'bid', amount: 20 },
      { kind: 'answerBid', match: true }
    );
    expect(state.players[0].cash).toBe(80);
    expect(state.players[1].cash).toBe(100);
    expect(state.players[0].hand).toContain(cardId);
  });

  it('pays the researcher when they let the card go, and they still draw', () => {
    const start = scenario(2);
    const cardId = showInMarket(start, 0, '磐石软件');
    const state = play(
      start,
      { kind: 'researchMarket', marketIndex: 0 },
      { kind: 'bid', amount: 20 },
      { kind: 'answerBid', match: false }
    );
    expect(state.players[0].cash).toBe(120);
    expect(state.players[1].cash).toBe(80);
    expect(state.players[1].hand).toEqual([cardId]);
    expect(state.players[0].hand).toHaveLength(1);
  });

  it('refuses a bid the bidder cannot pay on the spot', () => {
    const start = scenario(2);
    showInMarket(start, 0, '磐石软件');
    start.players[1].cash = 14;
    const asked = step(start, { kind: 'researchMarket', marketIndex: 0 });
    expect(() => step(asked, { kind: 'bid', amount: 15 })).toThrow('cannot pay');
  });

  it('draws three driver cards and keeps two', () => {
    const asked = step(scenario(2), { kind: 'researchDeck' });
    const [decision] = asked.pending;
    if (decision.kind !== 'keep') throw new Error('expected a keep decision');
    expect(decision.options).toHaveLength(3);
    expect(() => step(asked, { kind: 'keep', cardIds: decision.options })).toThrow('exactly 2');
    const kept = decision.options.slice(0, 2);
    const state = step(asked, { kind: 'keep', cardIds: kept });
    expect(state.players[0].hand).toEqual(kept);
    expect(state.driverDiscard).toEqual([decision.options[2]]);
  });

  it('draws four and keeps three with 投研', () => {
    const start = scenario(2);
    give(start, 0, '金石信托');
    const [decision] = step(start, { kind: 'researchDeck' }).pending;
    expect(decision).toMatchObject({ kind: 'keep', keep: 3 });
    if (decision.kind === 'keep') expect(decision.options).toHaveLength(4);
  });

  it('allows each action once a year and one action a turn', () => {
    const start = scenario(2);
    const state = play(start, { kind: 'researchDeck' });
    const [decision] = state.pending;
    if (decision.kind !== 'keep') throw new Error('expected a keep decision');
    const after = step(state, { kind: 'keep', cardIds: decision.options.slice(0, 2) });
    expect(() => step(after, { kind: 'pass', slot: 'exit' })).toThrow('already');
    const next = play(
      after,
      { kind: 'endTurn' },
      { kind: 'pass', slot: 'exit' },
      { kind: 'endTurn' }
    );
    expect(next.turn?.playerIndex).toBe(0);
    expect(() => step(next, { kind: 'researchDeck' })).toThrow('already used');
  });
});

describe('a list of cards that names one twice', () => {
  it('does not put the same drawn card into the hand twice', () => {
    const asked = step(scenario(2), { kind: 'researchDeck' });
    const [decision] = asked.pending;
    if (decision.kind !== 'keep') throw new Error('expected a keep decision');
    const [first, second] = decision.options;
    expect(() =>
      step(asked, { kind: 'keep', cardIds: [first, first, second] })
    ).toThrow('exactly 2');
  });

  it('does not discard the same card twice', () => {
    const start = scenario(2);
    start.players[0].hand = start.driverDeck.splice(-8);
    const asked = settle(start);
    const [first, second] = asked.players[0].hand;
    expect(() =>
      step(asked, { kind: 'discard', cardIds: [first, first, second] })
    ).toThrow('exactly 2');
  });
});

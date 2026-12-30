import { chooseAction } from '#src/v3/bot/choose';
import { applyAction, awaitedPlayer } from '#src/v3/game';
import type { GameState } from '#src/v3/state';
import { upgradeGame } from '#src/v3/upgrade';
import { toView } from '#src/v3/view';
import { checkInvariants } from '#tests/v3/invariants';
import { give, scenario } from '#tests/v3/scenario';

/** The game as the third edition would have saved it: without the new fields, with its own. */
function thirdEdition(state: GameState, extra: object = {}): GameState {
  const {
    driverMarket, flagshipMarket, flagshipDeck, removedFlagships, turn, players, ...rest
  } = structuredClone(state);
  void flagshipMarket;
  void flagshipDeck;
  void removedFlagships;
  const { issuedOn, boughtBack, freeAcquireFee, ...oldTurn } = turn!;
  void issuedOn;
  void boughtBack;
  void freeAcquireFee;
  return {
    ...rest,
    driverDeck: [...rest.driverDeck, ...driverMarket.flatMap(card => card ?? [])],
    turn: oldTurn,
    players: players.map(player => ({ ...player, milestones: ['cow'] })),
    milestoneRow: ['scale'],
    milestoneDeck: ['capital'],
    milestoneDiscard: [],
    trigger: null,
    finalQueue: [],
    checkpoint: '{}',
    steps: ['{}'],
    ...extra,
  } as unknown as GameState;
}

function begun(): GameState {
  const state = scenario(3);
  give(state, 0, '蜂巢数据', { growth: 2 });
  give(state, 1, '精工轴承');
  return state;
}

describe('a game saved by the third edition', () => {
  it('gets the new sections and milestones and can be played to its end', () => {
    let state = upgradeGame(thirdEdition(begun(), { year: 9 }));
    checkInvariants(state);
    expect(state.driverMarket.every(card => card !== null)).toBe(true);
    expect(state.players[0]).toMatchObject({ milestones: [] });
    expect(state.players[0].holdings[0].raisedHere).toBe(true);
    expect(state.steps).toEqual([]);
    expect(state).not.toHaveProperty('trigger');
    expect(toView(state, 0).scores).toHaveLength(3);
    while (state.phase !== 'finished') {
      state = applyAction(state, awaitedPlayer(state)!, chooseAction(state));
      checkInvariants(state);
    }
    expect(state.year).toBe(10);
  });

  it('goes on with a bid and with a settlement that was under way', () => {
    const bid = { kind: 'bid', playerIndex: 1, initiator: 0, marketIndex: 0, queue: [], high: null };
    const asked = upgradeGame(thirdEdition(begun(), { pending: [bid] }));
    expect(asked.pending[0]).toMatchObject({ section: 'companies' });
    const settlement = { step: 4, offset: 1, incomes: {}, compoundUsed: [], spillUsed: [] };
    const saved = upgradeGame(thirdEdition(begun(), { settlement, phase: 'settlement', turn: null }));
    expect(saved.settlement).toMatchObject({ step: 3, offset: 1 });
  });

  it('is over when its end had been triggered', () => {
    const state = upgradeGame(thirdEdition(begun(), { trigger: 1, finalQueue: [2] }));
    expect(state).toMatchObject({ phase: 'finished', turn: null, pending: [] });
  });

  it('is left alone when it is already of the fourth', () => {
    const state = begun();
    expect(upgradeGame(state)).toEqual(state);
  });
});

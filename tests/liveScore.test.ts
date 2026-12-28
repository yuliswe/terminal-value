import { chooseBotAction } from '#src/game/bot/choose';
import { randomBotPlan } from '#src/game/bot/plans';
import { actingPlayer, applyAction } from '#src/game/engine';
import { scoreSeats } from '#src/game/scoring';
import { createGame } from '#src/game/setup';
import type { GameState } from '#src/game/types';
import { toView } from '#src/game/view';
import {
  act,
  companyId,
  newGame,
  turn,
  withHand,
  withHolding,
  withPlayer,
} from '#tests/helpers';

function botGame(seed: number, playerCount: number): GameState {
  let planSeed = seed;
  const players = Array.from({ length: playerCount }, (_, index) => {
    const roll = randomBotPlan(planSeed);
    planSeed = roll.seed;
    return {
      id: `b${index}`,
      name: `Bot ${index}`,
      isBot: true,
      botPlan: roll.plan,
    };
  });
  return createGame({ players, seed });
}

function totals(state: GameState): number[] {
  return scoreSeats(state.players, state.multiples).map(line => line.total);
}

describe('live score', () => {
  it('starts everyone on their starting cash', () => {
    const state = newGame(4);
    expect(totals(state)).toEqual(state.players.map(player => player.cash));
  });

  it('does not move when a company is bought', () => {
    const cardId = companyId('蜂巢数据');
    const fresh = newGame(2);
    const buyer = fresh.turn.playerIndex;
    const start = withPlayer(withHand(fresh, buyer, [cardId]), buyer, {
      cash: 40,
    });
    const before = totals(start)[buyer];
    const after = turn(start, { type: 'acquire', cardId });
    expect(after.players[buyer].holdings).toHaveLength(1);
    expect(after.players[buyer].cash).toBeLessThanOrEqual(39);
    expect(totals(after)[buyer]).toBe(before);
  });

  it.each([2, 3, 4])(
    'is the same for every viewer through a whole %i-player game',
    playerCount => {
      let state = botGame(31, playerCount);
      let checked = 0;
      for (let move = 0; move < 5000; move++) {
        const actor = actingPlayer(state);
        if (actor === null) break;
        state = applyAction(state, actor, chooseBotAction(state, actor));
        if (move % 7 !== 0) continue;
        const truth = totals(state);
        for (const viewer of [null, ...state.players.keys()]) {
          const view = toView(state, viewer);
          const seen = scoreSeats(view.players, view.multiples);
          expect(seen.map(line => line.total)).toEqual(truth);
        }
        checked++;
      }
      expect(state.phase).toBe('finished');
      expect(checked).toBeGreaterThan(10);
    }
  );

  it('ends on exactly the final score sheet', () => {
    let state = botGame(8, 4);
    for (let move = 0; move < 5000; move++) {
      const actor = actingPlayer(state);
      if (actor === null) break;
      state = applyAction(state, actor, chooseBotAction(state, actor));
    }
    expect(state.phase).toBe('finished');
    expect(scoreSeats(state.players, state.multiples)).toEqual(
      state.result!.scores
    );
  });

  describe('what a turn changed', () => {
    const cardId = companyId('蜂巢数据');

    function beforeTotals(state: GameState): number[] | undefined {
      return state.turn.scoresBefore?.map(line => line.total);
    }

    function buyerWithCard(playerCount: number): {
      start: GameState;
      buyer: number;
    } {
      const fresh = newGame(playerCount);
      const buyer = fresh.turn.playerIndex;
      const start = withPlayer(withHand(fresh, buyer, [cardId]), buyer, {
        cash: 40,
      });
      return { start, buyer };
    }

    it('is not recorded until the first move of the turn', () => {
      expect(newGame(2).turn.scoresBefore).toBe(undefined);
    });

    it('keeps the scores from the start of the turn until it is confirmed', () => {
      const { start, buyer } = buyerWithCard(2);
      const bought = act(start, { type: 'acquire', cardId });
      expect(bought.turn.stage.kind).toBe('confirm');
      expect(beforeTotals(bought)).toEqual(totals(start));
      const confirmed = act(bought, { type: 'endTurn' });
      expect(confirmed.turn.playerIndex).not.toBe(buyer);
      expect(confirmed.turn.scoresBefore).toBe(undefined);
    });

    it('is cleared when the turn is taken back', () => {
      const { start } = buyerWithCard(2);
      const undone = act(act(start, { type: 'acquire', cardId }), {
        type: 'undo',
      });
      expect(undone.turn.stage.kind).toBe('choose');
      expect(undone.turn.scoresBefore).toBe(undefined);
    });

    it('shows a reinvestment as the terminal multiple minus its cost', () => {
      const fresh = newGame(2);
      const owner = fresh.turn.playerIndex;
      const start = withPlayer(withHolding(fresh, owner, '蜂巢数据'), owner, {
        cash: 40,
      });
      const grown = act(act(start, { type: 'operate' }), {
        type: 'reinvest',
        cardId,
      });
      // Risk 2 gives a terminal multiple of 8; the marker costs 4.
      expect(totals(grown)[owner] - beforeTotals(grown)![owner]).toBe(8 - 4);
    });

    it('shows borrowing as cash up and the debt penalty down', () => {
      const fresh = newGame(2);
      const owner = fresh.turn.playerIndex;
      const start = withHolding(fresh, owner, '北原石油');
      const borrowed = act(start, { type: 'finance', raise: 'debt', repay: 0 });
      const before = borrowed.turn.scoresBefore![owner];
      const now = scoreSeats(borrowed.players, borrowed.multiples)[owner];
      expect(now.cash - before.cash).toBe(10);
      expect(now.debt - before.debt).toBe(1);
      expect(now.total).toBe(before.total);
    });

    it('is visible to every player in their view', () => {
      const { start } = buyerWithCard(3);
      const bought = act(start, { type: 'acquire', cardId });
      for (const viewer of [null, 0, 1, 2])
        expect(
          toView(bought, viewer).turn.scoresBefore?.map(line => line.total)
        ).toEqual(totals(start));
    });
  });
});

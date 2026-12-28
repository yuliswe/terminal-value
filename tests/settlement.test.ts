import { BASELINE } from '#src/game/constants';
import { scoreSeat } from '#src/game/scoring';
import {
  act,
  companyId,
  newGame,
  passUntilSettlement,
  withHand,
  withHolding,
  withPlayer,
} from '#tests/helpers';
import type { GameState } from '#src/game/types';

/** Answers every year-end question with the plainest choice. */
function settle(state: GameState): GameState {
  let next = state;
  while (next.decision) {
    const { decision } = next;
    const player = next.players[decision.playerIndex];
    if (decision.kind === 'philosophy') {
      const tile = (['financing', 'picking', 'valuation'] as const).find(
        candidate => !player.philosophies[candidate]
      )!;
      const side = {
        financing: 'equity',
        picking: 'growth',
        valuation: 'intrinsic',
      } as const;
      next = act(next, { type: 'decidePhilosophy', tile, side: side[tile] });
    } else if (decision.kind === 'discard') {
      next = act(next, {
        type: 'decideDiscard',
        cardIds: player.hand.slice(0, decision.count),
      });
    } else if (decision.kind === 'retain') {
      next = act(next, { type: 'decideRetain', accept: false });
    } else {
      next = act(next, {
        type: 'decideDefault',
        cardId: player.holdings[0].cardId,
      });
    }
  }
  return next;
}

function calmYear(state: GameState): GameState {
  return { ...structuredClone(state), macro: 'calm' };
}

describe('year-end settlement', () => {
  it('asks every player for a philosophy in years 1, 3 and 5', () => {
    const state = passUntilSettlement(calmYear(newGame(3)));
    expect(state.phase).toBe('settlement');
    expect(state.decision).toMatchObject({
      kind: 'philosophy',
      playerIndex: state.startIndex,
    });
    const next = settle(state);
    expect(next.year).toBe(2);
    expect(next.players.every(player => player.philosophies.financing)).toBe(
      true
    );
  });

  it('pays deposit interest, cash flow and debt interest in order', () => {
    let state = calmYear(newGame(2));
    state = withHolding(state, 0, '巨石搜索');
    state = withPlayer(state, 0, { cash: 25, debt: 1 });
    const next = settle(passUntilSettlement(state));
    expect(next.players[0].cash).toBe(25 + 2 + 5 - 1);
  });

  it('moves multiples one step back to the baseline, then applies the macro card', () => {
    const state = structuredClone(newGame(2));
    state.macro = 'bubble';
    state.multiples = { tech: 6, consumer: 10, finance: 8, resources: 8 };
    state.market = [null, null, null, null];
    const next = settle(passUntilSettlement(state));
    expect(next.multiples.tech).toBe(6 + 1 + 2);
    expect(next.multiples.consumer).toBe(9);
  });

  it('puts an impairment marker on each declining company', () => {
    const state = withHolding(calmYear(newGame(2)), 0, '旧日门户');
    const next = settle(passUntilSettlement(state));
    expect(next.players[0].holdings[0].impairment).toBe(1);
  });

  it('forces a player who cannot pay to liquidate a company', () => {
    let state = calmYear(newGame(2));
    state = withHolding(state, 0, '量子芽');
    state = withPlayer(state, 0, { cash: 0 });
    const waiting = passUntilSettlement(state);
    expect(waiting.decision).toMatchObject({ kind: 'default', playerIndex: 0 });
    const next = settle(waiting);
    expect(next.players[0].holdings).toHaveLength(0);
    expect(next.players[0].cash).toBe(0);
    expect(next.players[0].exits).toBe(0);
  });

  it('turns new companies upright and rotates the start player', () => {
    const start = calmYear(newGame(3));
    const state = withHolding(start, 0, '蜂巢数据', { isNew: true });
    const next = settle(passUntilSettlement(state));
    expect(next.players[0].holdings[0].isNew).toBe(false);
    expect(next.startIndex).toBe((start.startIndex + 1) % 3);
    expect(next.players.every(player => player.usedSlots.length === 0)).toBe(
      true
    );
  });

  it('lets retained earnings trade a year of cash flow for a growth marker', () => {
    let state = calmYear(newGame(2));
    state = withHolding(state, 0, '小满咖啡');
    state = withPlayer(state, 0, { cash: 5 });
    const waiting = passUntilSettlement(state);
    expect(waiting.decision).toMatchObject({ kind: 'retain', amount: 2 });
    const next = settle(act(waiting, { type: 'decideRetain', accept: true }));
    expect(next.players[0].holdings[0].growth).toBe(1);
    expect(next.players[0].cash).toBe(5);
  });
});

describe('end of the game', () => {
  function withFiveCompanies(state: GameState, playerIndex: number): GameState {
    let next = state;
    for (const name of [
      '蜂巢数据',
      '北辰游戏',
      '光年支付',
      '星图软件',
      '极点云',
    ])
      next = withHolding(next, playerIndex, name);
    return next;
  }

  it('is triggered by the fifth milestone and gives everyone else one action', () => {
    const start = newGame(3);
    const me = start.turn.playerIndex;
    let state = withFiveCompanies(start, me);
    state.milestones = [
      'scale',
      'capital',
      'leader',
      'star',
      'steady',
      'lifecycle',
      'cashCow',
    ];
    state.players[me].milestones = ['capital', 'leader', 'star', 'steady'];
    state = act(state, { type: 'pass', slot: 'research' });
    expect(state.turn.stage.kind).toBe('claim');
    state = act(state, { type: 'claim', milestone: 'scale' });
    expect(state.trigger).toBe(me);
    expect(state.turn.final).toBe(true);
    expect(state.turn.playerIndex).toBe((me + 1) % 3);

    const frozen = state.multiples.tech;
    state = withHand(state, state.turn.playerIndex, [companyId('银梭网络')]);
    state = act(state, { type: 'acquire', cardId: companyId('银梭网络') });
    expect(state.multiples.tech).toBe(frozen);
    state = act(state, { type: 'pass', slot: 'research' });
    expect(state.phase).toBe('finished');
    expect(state.result!.scores).toHaveLength(3);
  });

  it('scores a company bought in the final year at the cash paid for it', () => {
    let state = withHolding(newGame(2), 0, '巨石搜索', {
      isNew: true,
      paid: 45,
    });
    state = withPlayer(state, 0, { cash: 10 });
    const line = scoreSeat(state.players[0], 0, BASELINE);
    expect(line.companies[0]).toMatchObject({ value: 45, atCost: true });
    expect(line.total).toBe(55);
  });

  it('scores intrinsic value at the terminal multiple and market value at the industry multiple', () => {
    let state = withHolding(newGame(2), 0, '蜂巢数据', { growth: 3 });
    state = withPlayer(state, 0, { cash: 0, debt: 1, dilution: 1 });
    const hot = { ...BASELINE, tech: 10 };
    expect(scoreSeat(state.players[0], 0, hot).total).toBe(5 * 9 - 20);
    state = withPlayer(state, 0, {}, { valuation: 'market' });
    expect(scoreSeat(state.players[0], 0, hot).total).toBe(5 * 10 - 20);
  });
});

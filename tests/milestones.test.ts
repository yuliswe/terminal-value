import { MILESTONES } from '#src/game/data/milestones';
import {
  claimableMilestones,
  meetsMilestone,
  milestoneSlots,
} from '#src/game/milestones';
import type { GameState, MilestoneId, Seat } from '#src/game/types';
import { GameError } from '#src/game/errors';
import { act, newGame, turn, withHolding, withPlayer } from '#tests/helpers';

function seatWith(
  names: string[],
  patch: Parameters<typeof withPlayer>[2] = {},
  markers: (state: GameState) => void = () => undefined
): Seat {
  let state = newGame(2);
  for (const name of names) state = withHolding(state, 0, name);
  state = withPlayer(state, 0, patch);
  markers(state);
  return state.players[0];
}

const FIVE = ['蜂巢数据', '北辰游戏', '光年支付', '星图软件', '极点云'];

/** For every milestone: a seat that just meets it and one that just misses. */
const CASES: Record<MilestoneId, { meets: Seat; misses: Seat }> = {
  scale: { meets: seatWith(FIVE), misses: seatWith(FIVE.slice(0, 4)) },
  capital: {
    meets: seatWith([], { cash: 110 }),
    misses: seatWith([], { cash: 110, debt: 1 }),
  },
  cashCow: {
    meets: seatWith(
      ['巨石搜索', '中原银行', '北原石油', '黑石煤业', '荒原油砂'],
      {},
      state => {
        state.players[0].holdings[0].efficiency = 1;
      }
    ),
    misses: seatWith([
      '巨石搜索',
      '中原银行',
      '北原石油',
      '黑石煤业',
      '荒原油砂',
    ]),
  },
  growthEngine: {
    meets: seatWith(['量子芽', '灵犀智能'], {}, state => {
      for (const holding of state.players[0].holdings) holding.growth = 6;
    }),
    misses: seatWith(['量子芽', '灵犀智能'], {}, state => {
      state.players[0].holdings[0].growth = 6;
      state.players[0].holdings[1].growth = 5;
      state.players[0].holdings[1].efficiency = 3;
    }),
  },
  steady: {
    meets: seatWith(['清源水务', '百年酱园', '金石信托', '长河电力']),
    misses: seatWith([
      '清源水务',
      '百年酱园',
      '金石信托',
      '青山铜业',
      '国望证券',
    ]),
  },
  leader: {
    meets: seatWith(['泰和保险', '安信担保', '中原银行']),
    misses: seatWith(['泰和保险', '安信担保', '蜂巢数据']),
  },
  diversified: {
    meets: seatWith(['蜂巢数据', '谷雨食品', '泰和保险', '金沙矿业']),
    misses: seatWith(['蜂巢数据', '谷雨食品', '泰和保险', '安信担保']),
  },
  lifecycle: {
    meets: seatWith(['量子芽', '蜂巢数据', '泰和保险']),
    misses: seatWith(['量子芽', '灵犀智能', '蜂巢数据', '北辰游戏']),
  },
  star: {
    meets: seatWith(['巨石搜索'], {}, state => {
      state.players[0].holdings[0].efficiency = 2;
    }),
    misses: seatWith(['巨石搜索'], {}, state => {
      state.players[0].holdings[0].efficiency = 1;
    }),
  },
  coverage: {
    meets: seatWith(['巨石搜索', '中原银行', '北原石油', '泰和保险'], {
      debt: 2,
    }),
    misses: seatWith(['巨石搜索', '中原银行', '北原石油', '泰和保险'], {
      debt: 1,
    }),
  },
  exits4: {
    meets: seatWith([], { exits: 4 }),
    misses: seatWith([], { exits: 3 }),
  },
  exits6: {
    meets: seatWith([], { exits: 6 }),
    misses: seatWith([], { exits: 5 }),
  },
};

describe('milestone conditions', () => {
  it.each(Object.keys(MILESTONES) as MilestoneId[])('%s', id => {
    expect(meetsMilestone(CASES[id].meets, id)).toBe(true);
    expect(meetsMilestone(CASES[id].misses, id)).toBe(false);
  });
});

describe('claiming milestones', () => {
  function readyToClaim(playerCount: number): { state: GameState; me: number } {
    const start = newGame(playerCount);
    const me = start.turn.playerIndex;
    let state = start;
    for (const name of FIVE) state = withHolding(state, me, name);
    state.milestones = [
      'scale',
      'capital',
      'leader',
      'lifecycle',
      'star',
      'steady',
      'cashCow',
    ];
    return { state, me };
  }

  it('offers a claim only at the end of the turn, one marker per turn', () => {
    const { state, me } = readyToClaim(3);
    expect(claimableMilestones(state, me)).toEqual(['scale', 'leader']);
    expect(() => act(state, { type: 'claim', milestone: 'scale' })).toThrow(
      GameError
    );
    const passed = act(state, { type: 'pass', slot: 'research' });
    expect(passed.turn.stage.kind).toBe('confirm');
    const claimed = act(passed, { type: 'claim', milestone: 'scale' });
    expect(claimed.players[me]).toMatchObject({
      milestones: ['scale'],
      milestonePoints: 10,
    });
    expect(() => act(claimed, { type: 'claim', milestone: 'leader' })).toThrow(
      '每回合最多放 1 个'
    );
    expect(act(claimed, { type: 'endTurn' }).turn.playerIndex).not.toBe(me);
  });

  it('lets the player decline, and keeps the milestone open for later', () => {
    const { state, me } = readyToClaim(3);
    const skipped = turn(state, { type: 'pass', slot: 'research' });
    expect(skipped.players[me].milestones).toEqual([]);
    expect(claimableMilestones(skipped, me)).toContain('scale');
  });

  it('pays 10, 6 and 4 points in order, and nothing once the places are gone', () => {
    const { state, me } = readyToClaim(4);
    state.claims.scale = [(me + 1) % 4, (me + 2) % 4];
    const third = act(act(state, { type: 'pass', slot: 'research' }), {
      type: 'claim',
      milestone: 'scale',
    });
    expect(third.players[me].milestonePoints).toBe(4);
    state.claims.scale = [(me + 1) % 4, (me + 2) % 4, (me + 3) % 4];
    expect(claimableMilestones(state, me)).toEqual(['leader']);
  });

  it('uses only two places in a two-player game', () => {
    expect(milestoneSlots(2)).toBe(2);
    expect(milestoneSlots(3)).toBe(3);
    const { state, me } = readyToClaim(2);
    state.claims.scale = [1 - me, 1 - me];
    expect(claimableMilestones(state, me)).not.toContain('scale');
  });

  it('never lets a player hold two places on one milestone', () => {
    const { state, me } = readyToClaim(3);
    state.players[me].milestones = ['scale'];
    state.claims.scale = [me];
    expect(claimableMilestones(state, me)).toEqual(['leader']);
  });
});

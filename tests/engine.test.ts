import { BASELINE } from '#src/game/constants';
import { GameError } from '#src/game/errors';
import { applyAction } from '#src/game/engine';
import { toView } from '#src/game/view';
import {
  act,
  companyId,
  driverId,
  newGame,
  turn,
  withHand,
  withHolding,
  withPlayer,
} from '#tests/helpers';

describe('turn order', () => {
  it('rejects a move from a player whose turn it is not', () => {
    const state = newGame();
    const other = (state.turn.playerIndex + 1) % 4;
    expect(() =>
      applyAction(state, other, { type: 'pass', slot: 'research' })
    ).toThrow(GameError);
  });

  it('lets each action space be used once a year', () => {
    let state = newGame(2);
    const first = state.turn.playerIndex;
    state = turn(state, { type: 'pass', slot: 'finance' });
    state = turn(state, { type: 'pass', slot: 'finance' });
    expect(state.turn.playerIndex).toBe(first);
    expect(() => act(state, { type: 'pass', slot: 'finance' })).toThrow(
      '今年已经用过'
    );
  });

  it('leaves the original state untouched', () => {
    const state = newGame();
    const before = JSON.stringify(state);
    act(state, { type: 'research', source: 'deck' });
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('research', () => {
  it('takes a market card, refills the slot and draws one more', () => {
    const state = newGame();
    const me = state.turn.playerIndex;
    const taken = state.market[2]!;
    const next = act(state, {
      type: 'research',
      source: 'market',
      marketIndex: 2,
    });
    expect(next.players[me].hand).toContain(taken);
    expect(next.players[me].hand).toHaveLength(6);
    expect(next.market[2]).not.toBe(taken);
    expect(next.market[2]).not.toBeNull();
  });

  it('draws three, keeps two and hides the drawn cards from other players', () => {
    const state = newGame();
    const me = state.turn.playerIndex;
    const drawn = act(state, { type: 'research', source: 'deck' });
    expect(drawn.turn.stage.kind).toBe('researchKeep');
    const { stage } = drawn.turn;
    if (stage.kind !== 'researchKeep') throw new Error('unreachable');
    expect(stage.cards).toHaveLength(3);
    const rivalView = toView(drawn, (me + 1) % 4);
    expect(rivalView.turn.stage).toEqual({ kind: 'researchKeep', cards: [] });
    const kept = act(drawn, { type: 'researchKeep', discard: stage.cards[0] });
    expect(kept.players[me].hand).toHaveLength(6);
    expect(kept.discard).toContain(stage.cards[0]);
  });
});

describe('acquire', () => {
  it('pays the price, raises the multiple and locks the company for the year', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    const cardId = companyId('蜂巢数据');
    const state = withHand(start, me, [cardId]);
    const { cash } = state.players[me];
    const next = act(state, { type: 'acquire', cardId });
    expect(next.players[me].cash).toBe(cash - 2 * BASELINE.tech);
    expect(next.multiples.tech).toBe(BASELINE.tech + 1);
    expect(next.players[me].holdings[0]).toMatchObject({ cardId, isNew: true });
  });

  it('refuses a company the philosophy has given up', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    let state = withHand(start, me, [companyId('旧日门户')]);
    state = withPlayer(state, me, {}, { picking: 'growth' });
    expect(() =>
      act(state, { type: 'acquire', cardId: companyId('旧日门户') })
    ).toThrow('成长派不能收购衰退期公司');
  });

  it('pays net cash right after the purchase', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    const state = withPlayer(withHand(start, me, [companyId('磐石软件')]), me, {
      cash: 30,
    });
    const next = act(state, { type: 'acquire', cardId: companyId('磐石软件') });
    expect(next.players[me].cash).toBe(30 - 27 + 4);
  });
});

describe('operate', () => {
  it('limits growth markers per company per action and charges for each', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    let state = withHolding(start, me, '蜂巢数据');
    state = withPlayer(state, me, { cash: 50 });
    const cardId = companyId('蜂巢数据');
    state = act(state, { type: 'operate' });
    state = act(state, { type: 'reinvest', cardId });
    state = act(state, { type: 'reinvest', cardId });
    expect(state.players[me].cash).toBe(50 - 8);
    expect(() => act(state, { type: 'reinvest', cardId })).toThrow(GameError);
  });

  it('plays at most two driver cards', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    const cards = [
      driverId('upgrade', 1),
      driverId('upgrade', 2),
      driverId('upgrade', 3),
    ];
    let state = withHand(start, me, cards);
    state = act(state, { type: 'operate' });
    state = act(state, {
      type: 'playDriver',
      cardId: cards[0],
      industry: 'finance',
    });
    state = act(state, {
      type: 'playDriver',
      cardId: cards[1],
      industry: 'finance',
    });
    expect(state.multiples.finance).toBe(10);
    expect(() =>
      act(state, { type: 'playDriver', cardId: cards[2], industry: 'tech' })
    ).toThrow('最多打 2 张');
  });

  it('stops a short report at a moat', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    const rival = (me + 1) % 4;
    let state = withHolding(start, rival, '巨石搜索');
    state = withHand(state, me, [driverId('short')]);
    state = act(state, { type: 'operate' });
    expect(() =>
      act(state, {
        type: 'playDriver',
        cardId: driverId('short'),
        target: companyId('巨石搜索'),
      })
    ).toThrow('护城河');
  });
});

describe('finance', () => {
  it('issues debt up to the cap and equity without one', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    expect(() =>
      act(start, { type: 'finance', raise: 'debt', repay: 0 })
    ).toThrow('上限');
    const next = act(start, { type: 'finance', raise: 'equity', repay: 0 });
    expect(next.players[me].dilution).toBe(1);
    expect(next.players[me].cash).toBe(start.players[me].cash + 7);
  });
});

describe('exit', () => {
  it('sells at the sale price and lowers the multiple', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    const state = withHolding(start, me, '蜂巢数据', { growth: 3 });
    const next = act(state, {
      type: 'exit',
      cardId: companyId('蜂巢数据'),
      mode: 'sell',
    });
    expect(next.players[me].cash).toBe(state.players[me].cash + 45);
    expect(next.multiples.tech).toBe(BASELINE.tech - 1);
    expect(next.players[me].exits).toBe(1);
  });

  it('cannot exit a company bought this year', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    const state = withHolding(start, me, '蜂巢数据', { isNew: true });
    expect(() =>
      act(state, { type: 'exit', cardId: companyId('蜂巢数据'), mode: 'sell' })
    ).toThrow('今年刚收购');
  });

  it('offers a replacement purchase after an exit from a full portfolio', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    let state = start;
    for (const name of [
      '蜂巢数据',
      '北辰游戏',
      '光年支付',
      '星图软件',
      '极点云',
    ])
      state = withHolding(state, me, name);
    state = withHand(state, me, [companyId('银梭网络')]);
    state = act(state, {
      type: 'exit',
      cardId: companyId('极点云'),
      mode: 'sell',
    });
    expect(state.turn.stage.kind).toBe('swap');
    state = act(state, { type: 'acquire', cardId: companyId('银梭网络') });
    expect(state.players[me].holdings).toHaveLength(5);
    expect(state.players[me].usedSlots).toEqual(['exit']);
  });
});

describe('hidden information', () => {
  it('shows a player their own hand and only the size of the others', () => {
    const state = newGame();
    const view = toView(state, 1);
    expect(view.players[1].hand).toEqual(state.players[1].hand);
    expect(view.players[0].hand).toEqual([]);
    expect(view.players[0].handCount).toBe(4);
    expect(view).not.toHaveProperty('deck');
    expect(view).not.toHaveProperty('macroDeck');
  });
});

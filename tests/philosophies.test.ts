import { BASELINE } from '#src/game/constants';
import {
  acquirePrice,
  debtCap,
  interestDue,
  reinvestCost,
  reinvestLimit,
} from '#src/game/rules';
import { companyOf } from '#src/game/cards';
import { scoreSeat } from '#src/game/scoring';
import type { GameState, Philosophies } from '#src/game/types';
import {
  act,
  calmYear,
  companyId,
  newGame,
  passUntilSettlement,
  withHand,
  withHolding,
  withPlayer,
} from '#tests/helpers';

function seated(philosophies: Philosophies): { state: GameState; me: number } {
  const start = newGame();
  const me = start.turn.playerIndex;
  return { state: withPlayer(start, me, { cash: 60 }, philosophies), me };
}

describe('融资之道 financing', () => {
  it('杠杆派 leverage: 2 less interest a year, debt cap one higher, no new shares', () => {
    const { state, me } = seated({ financing: 'leverage' });
    expect(debtCap(state.players[me])).toBe(1);
    expect(
      interestDue(withPlayer(state, me, { debt: 2 }).players[me], 'calm')
    ).toBe(0);
    expect(
      interestDue(withPlayer(state, me, { debt: 3 }).players[me], 'calm')
    ).toBe(1);
    const next = act(state, { type: 'finance', raise: 'debt', repay: 0 });
    expect(next.players[me]).toMatchObject({ debt: 1, cash: 70 });
    expect(() =>
      act(state, { type: 'finance', raise: 'equity', repay: 0 })
    ).toThrow('杠杆派不能增发');
  });

  it('股权派 equity: 2 more cash per share issue, no new debt, old debt can still be repaid', () => {
    const { state, me } = seated({ financing: 'equity' });
    const next = act(state, { type: 'finance', raise: 'equity', repay: 0 });
    expect(next.players[me]).toMatchObject({ dilution: 1, cash: 69 });
    const indebted = withPlayer(withHolding(state, me, '泰和保险'), me, {
      debt: 1,
    });
    expect(() =>
      act(indebted, { type: 'finance', raise: 'debt', repay: 0 })
    ).toThrow('股权派不能发债');
    const repaid = act(indebted, { type: 'finance', raise: null, repay: 1 });
    expect(repaid.players[me]).toMatchObject({ debt: 0, cash: 50 });
  });
});

describe('选股之道 picking', () => {
  it('成长派 growth: reinvestment costs 1 less, three markers per action, no declining companies', () => {
    const { state, me } = seated({ picking: 'growth' });
    const owner = withHolding(state, me, '蜂巢数据');
    const [holding] = owner.players[me].holdings;
    expect(reinvestCost(holding, owner.players[me], 0)).toBe(3);
    expect(reinvestLimit(holding, owner.players[me])).toBe(3);
    const cardId = companyId('老友论坛');
    expect(() =>
      act(withHand(state, me, [cardId]), { type: 'acquire', cardId })
    ).toThrow('成长派不能收购衰退期公司');
  });

  it('价值派 value: 10 off mature companies, 7 off declining ones, no startups', () => {
    const { state, me } = seated({ picking: 'value' });
    const price = (name: string) =>
      acquirePrice({
        card: companyOf(companyId(name)),
        multiples: BASELINE,
        philosophies: state.players[me].philosophies,
      });
    expect(price('中原银行')).toBe(40 - 10);
    expect(price('荒原油砂')).toBe(16 - 7);
    expect(price('老友论坛')).toBe(9 - 7);
    expect(price('旧日门户')).toBe(9 - 7);
    expect(price('蜂巢数据')).toBe(18);
    const cardId = companyId('量子芽');
    expect(() =>
      act(withHand(state, me, [cardId]), { type: 'acquire', cardId })
    ).toThrow('价值派不能收购初创期公司');
  });

  it('bans only new purchases: a company bought earlier can be kept and grown', () => {
    const { state, me } = seated({ picking: 'value' });
    const owner = withHolding(state, me, '量子芽');
    const grown = act(act(owner, { type: 'operate' }), {
      type: 'reinvest',
      cardId: companyId('量子芽'),
    });
    expect(grown.players[me].holdings[0].growth).toBe(1);
  });
});

describe('估值之道 valuation', () => {
  it('内在价值派 intrinsic: margin of safety on every purchase, terminal value at the end', () => {
    const { state, me } = seated({ valuation: 'intrinsic' });
    const cardId = companyId('中原银行');
    const next = act(withHand(state, me, [cardId]), {
      type: 'acquire',
      cardId,
    });
    expect(next.players[me].cash).toBe(60 - (40 - 5));
    const owner = withPlayer(withHolding(state, me, '中原银行'), me, {
      cash: 0,
    });
    const hot = { ...BASELINE, finance: 10 };
    expect(scoreSeat(owner.players[me], me, hot).total).toBe(5 * 9);
  });

  it('市场定价派 market: scores at the industry multiple and may buy after any exit', () => {
    const { state, me } = seated({ valuation: 'market' });
    const owner = withPlayer(withHolding(state, me, '中原银行'), me, {
      cash: 0,
    });
    const hot = { ...BASELINE, finance: 10 };
    expect(scoreSeat(owner.players[me], me, hot).total).toBe(5 * 10);
    const trader = withHand(withHolding(state, me, '中原银行'), me, [
      companyId('蜂巢数据'),
    ]);
    const sold = act(trader, {
      type: 'exit',
      cardId: companyId('中原银行'),
      mode: 'sell',
    });
    expect(sold.turn.stage.kind).toBe('swap');
    const plain = seated({});
    const untraded = withHand(
      withHolding(plain.state, plain.me, '中原银行'),
      plain.me,
      [companyId('蜂巢数据')]
    );
    const soldPlain = act(untraded, {
      type: 'exit',
      cardId: companyId('中原银行'),
      mode: 'sell',
    });
    expect(soldPlain.turn.stage.kind).not.toBe('swap');
  });

  it('scores a player who never chose as intrinsic', () => {
    const { state, me } = seated({});
    const owner = withPlayer(withHolding(state, me, '中原银行'), me, {
      cash: 0,
    });
    const line = scoreSeat(owner.players[me], me, { ...BASELINE, finance: 10 });
    expect(line).toMatchObject({ valuation: 'intrinsic', total: 45 });
  });
});

describe('flipping a tile', () => {
  it('is permanent, in the order the player likes, one tile per philosophy year', () => {
    const waiting = passUntilSettlement(calmYear(newGame(2)));
    const first = waiting.decision!.playerIndex;
    expect(() =>
      act(waiting, {
        type: 'decidePhilosophy',
        tile: 'valuation',
        side: 'growth',
      })
    ).toThrow('没有这块理念板块');
    const flipped = act(waiting, {
      type: 'decidePhilosophy',
      tile: 'valuation',
      side: 'market',
    });
    expect(flipped.players[first].philosophies).toEqual({
      valuation: 'market',
    });
    expect(flipped.decision).toMatchObject({
      kind: 'philosophy',
      playerIndex: 1 - first,
    });
    const again = structuredClone(flipped);
    again.decision = { kind: 'philosophy', playerIndex: first };
    expect(() =>
      act(again, {
        type: 'decidePhilosophy',
        tile: 'valuation',
        side: 'intrinsic',
      })
    ).toThrow('已经翻定');
  });

  it('does not ask in years 2 and 4', () => {
    const state = calmYear(newGame(2));
    state.year = 2;
    const next = passUntilSettlement(state);
    expect(next.year).toBe(3);
    expect(next.phase).toBe('playing');
  });
});

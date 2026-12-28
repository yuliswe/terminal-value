import { BASELINE } from '#src/game/constants';
import { GameError } from '#src/game/errors';
import {
  currentCashFlow,
  debtCap,
  interestDue,
  liquidationValue,
  reinvestCost,
  reinvestLimit,
  riskOf,
  saleBase,
  salePrice,
  yearEndCashFlow,
} from '#src/game/rules';
import { scoreSeat } from '#src/game/scoring';
import type { Action, GameState } from '#src/game/types';
import {
  act,
  calmYear,
  companyId,
  driverId,
  endYear,
  newGame,
  passUntilSettlement,
  settle,
  withHand,
  withHolding,
  withMacro,
  withPlayer,
} from '#tests/helpers';

/** A game where the player to move owns one company and has plenty of cash. */
function owning(
  name: string,
  patch: Parameters<typeof withHolding>[3] = {}
): { state: GameState; me: number; cardId: string } {
  const start = newGame();
  const me = start.turn.playerIndex;
  const state = withPlayer(withHolding(start, me, name, patch), me, {
    cash: 60,
  });
  return { state, me, cardId: companyId(name) };
}

function operate(state: GameState, ...actions: Action[]): GameState {
  return actions.reduce(act, act(state, { type: 'operate' }));
}

describe('startup skills', () => {
  it('烧钱扩张 cash burn: one more growth marker per action, and one more again for growth investors', () => {
    const { state, me, cardId } = owning('云雀机器人');
    const reinvest: Action = { type: 'reinvest', cardId };
    const three = operate(state, reinvest, reinvest, reinvest);
    expect(three.players[me].holdings[0].growth).toBe(3);
    expect(three.players[me].cash).toBe(60 - 3 * 4);
    expect(() => act(three, reinvest)).toThrow(GameError);
    const growth = withPlayer(state, me, {}, { picking: 'growth' });
    expect(
      reinvestLimit(growth.players[me].holdings[0], growth.players[me])
    ).toBe(4);
  });

  it('员工期权 employee options: cost 1 lower, and a dilution marker when it grows up', () => {
    const { state, me, cardId } = owning('星尘算力', { growth: 5 });
    expect(
      reinvestCost(state.players[me].holdings[0], state.players[me], 0)
    ).toBe(3);
    const next = operate(state, { type: 'reinvest', cardId });
    expect(next.players[me].dilution).toBe(1);
    expect(riskOf(next.players[me].holdings[0])).toBe(2);
  });

  it('经营杠杆 operating leverage: a free efficiency marker when it grows up', () => {
    const { state, me, cardId } = owning('微光芯片', { growth: 5 });
    const next = operate(state, { type: 'reinvest', cardId });
    expect(next.players[me].holdings[0]).toMatchObject({
      growth: 6,
      efficiency: 1,
    });
  });

  it('先发优势 first mover: may pay the reinvestment cost at once for a growth marker', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    const cardId = companyId('野莓茶饮');
    const state = withPlayer(withHand(start, me, [cardId]), me, { cash: 30 });
    const used = act(state, { type: 'acquire', cardId, firstMover: true });
    expect(used.players[me].cash).toBe(30 - 8 - 4);
    expect(used.players[me].holdings[0]).toMatchObject({ growth: 1, paid: 12 });
    const skipped = act(state, { type: 'acquire', cardId });
    expect(skipped.players[me].holdings[0]).toMatchObject({
      growth: 0,
      paid: 8,
    });
  });

  it('亏损结转 net operating losses: 5 cash when it grows up', () => {
    const { state, me, cardId } = owning('深海锂业', { growth: 5 });
    const next = operate(state, { type: 'reinvest', cardId });
    expect(next.players[me].cash).toBe(60 - 4 + 5);
  });
});

describe('growth-stage skills', () => {
  it('网络效应 network effect: the third and later growth markers are free', () => {
    const { state, me, cardId } = owning('极点云', { growth: 1 });
    const reinvest: Action = { type: 'reinvest', cardId };
    const next = operate(state, reinvest, reinvest);
    expect(next.players[me].cash).toBe(60 - 4 - 0);
    expect(next.players[me].holdings[0].growth).toBe(3);
  });

  it('品牌 brand: the first growth marker of each action costs 2 less', () => {
    const { state, me, cardId } = owning('青柠美妆');
    const reinvest: Action = { type: 'reinvest', cardId };
    expect(operate(state, reinvest).players[me].cash).toBe(60 - 2);
    expect(operate(state, reinvest, reinvest).players[me].cash).toBe(
      60 - 2 - 4
    );
  });

  it('留存收益 retained earnings: skip its cash flow for a free growth marker, until the track is full', () => {
    const { state, me } = owning('小满咖啡');
    const waiting = passUntilSettlement(calmYear(state));
    expect(waiting.decision).toMatchObject({
      kind: 'retain',
      skill: 'retainedEarnings',
      amount: 2,
    });
    const kept = settle(act(waiting, { type: 'decideRetain', accept: true }));
    expect(kept.players[me].holdings[0].growth).toBe(1);
    const full = owning('小满咖啡', { growth: 3 });
    expect(passUntilSettlement(calmYear(full.state)).decision?.kind).not.toBe(
      'retain'
    );
  });

  it('融资轮 financing round: a free growth marker every time you issue equity', () => {
    const { state, me } = owning('微光保险');
    const next = act(state, { type: 'finance', raise: 'equity', repay: 0 });
    expect(next.players[me].holdings[0].growth).toBe(1);
    expect(next.players[me].dilution).toBe(1);
  });

  it('并购标的 takeover target: sells one multiple higher, 10 at most', () => {
    const { state, me, cardId } = owning('蓝鲸财富');
    const next = act(state, { type: 'exit', cardId, mode: 'sell' });
    expect(next.players[me].cash).toBe(60 + 2 * (BASELINE.finance + 1));
    const top = { ...BASELINE, finance: 10 };
    const [holding] = state.players[me].holdings;
    expect(
      salePrice({ holding, seat: state.players[me], multiples: top })
    ).toBe(20);
  });

  it('产业链 vertical integration: counts one more efficiency marker with another resources company', () => {
    const alone = owning('绿洲光伏');
    expect(
      currentCashFlow(
        alone.state.players[alone.me].holdings[0],
        alone.state.players[alone.me]
      )
    ).toBe(1);
    const paired = withHolding(alone.state, alone.me, '金沙矿业');
    const seat = paired.players[alone.me];
    expect(currentCashFlow(seat.holdings[0], seat)).toBe(2);
    expect(saleBase(seat.holdings[0], seat)).toBe(2);
    const other = withHolding(alone.state, alone.me, '泰和保险');
    expect(
      currentCashFlow(
        other.players[alone.me].holdings[0],
        other.players[alone.me]
      )
    ).toBe(1);
  });
});

describe('mature-stage skills', () => {
  it('净现金 net cash: 4 cash right after buying it', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    const cardId = companyId('磐石软件');
    const state = withPlayer(withHand(start, me, [cardId]), me, { cash: 40 });
    expect(act(state, { type: 'acquire', cardId }).players[me].cash).toBe(
      40 - 27 + 4
    );
  });

  it('回购 buyback: skip its cash flow to discard a dilution marker', () => {
    const { state, me } = owning('恒星硬件');
    const diluted = withPlayer(calmYear(state), me, { cash: 5, dilution: 1 });
    const waiting = passUntilSettlement(diluted);
    expect(waiting.decision).toMatchObject({
      kind: 'retain',
      skill: 'buyback',
      amount: 4,
    });
    const next = settle(act(waiting, { type: 'decideRetain', accept: true }));
    expect(next.players[me].dilution).toBe(0);
    expect(next.players[me].cash).toBe(5);
    const clean = withPlayer(calmYear(state), me, { dilution: 0 });
    expect(passUntilSettlement(clean).decision?.kind).not.toBe('retain');
  });

  it('护城河 moat: immune to short reports and to structural headwinds', () => {
    const { state, me, cardId } = owning('巨石搜索');
    const hit = endYear(
      withMacro(withHolding(state, me, '天枢半导体'), 'headwind-tech')
    );
    const [moated, plain] = hit.players[me].holdings;
    expect(moated.impairment).toBe(0);
    expect(plain.impairment).toBe(1);
    const rival = (me + 1) % 4;
    const shorting = withHand(
      {
        ...structuredClone(state),
        turn: { ...state.turn, playerIndex: rival },
      },
      rival,
      [driverId('short')]
    );
    expect(() =>
      operate(shorting, {
        type: 'playDriver',
        cardId: driverId('short'),
        target: cardId,
      })
    ).toThrow('护城河');
  });

  it('低贝塔 low beta: buys at the lower of current and baseline, sells and market-scores at the higher', () => {
    const { state, me, cardId } = owning('百年酱园');
    const cold = { ...state, multiples: { ...BASELINE, consumer: 6 } };
    const sold = act(cold, { type: 'exit', cardId, mode: 'sell' });
    expect(sold.players[me].cash).toBe(60 + 3 * 8);
    const market = withPlayer(cold, me, { cash: 0 }, { valuation: 'market' });
    expect(scoreSeat(market.players[me], me, cold.multiples).total).toBe(3 * 8);
    const hot = { ...BASELINE, consumer: 10 };
    expect(scoreSeat(market.players[me], me, hot).total).toBe(3 * 10);
  });

  it('分部估值 sum of the parts: 4 more cash when sold', () => {
    const { state, me, cardId } = owning('安居家居');
    const next = act(state, { type: 'exit', cardId, mode: 'sell' });
    expect(next.players[me].cash).toBe(60 + 4 * 8 + 4);
  });

  it('牌照 license: debt cap one higher', () => {
    const { state, me } = owning('江南银行');
    expect(debtCap(state.players[me])).toBe(2);
    const plain = owning('泰和保险');
    expect(debtCap(plain.state.players[plain.me])).toBe(1);
  });

  it('交叉持股 cross holdings: 2 points for each other company at the end', () => {
    const { state, me } = owning('金石信托');
    const three = withHolding(
      withHolding(state, me, '泰和保险'),
      me,
      '蜂巢数据'
    );
    expect(scoreSeat(three.players[me], me, BASELINE).crossHoldings).toBe(4);
    expect(scoreSeat(state.players[me], me, BASELINE).crossHoldings).toBe(0);
  });

  it('资产抵押 collateral: 5 more cash each time you issue debt', () => {
    const { state, me } = owning('永安租赁');
    const next = act(state, { type: 'finance', raise: 'debt', repay: 0 });
    expect(next.players[me].cash).toBe(60 + 15);
  });

  it('投资级评级 credit rating: 2 less debt interest a year, never below 0', () => {
    const { state, me } = owning('中原银行');
    expect(
      interestDue(withPlayer(state, me, { debt: 3 }).players[me], 'calm')
    ).toBe(1);
    expect(
      interestDue(withPlayer(state, me, { debt: 1 }).players[me], 'calm')
    ).toBe(0);
    expect(
      interestDue(withPlayer(state, me, { debt: 3 }).players[me], 'hike')
    ).toBe(4);
  });

  it('管理层更换 management change: free risk −1 in an operate action, once per action', () => {
    const { state, me, cardId } = owning('国望证券');
    const next = operate(state, { type: 'useSkill', cardId });
    expect(riskOf(next.players[me].holdings[0])).toBe(1);
    expect(next.players[me].cash).toBe(60);
    expect(() => act(next, { type: 'useSkill', cardId })).toThrow(
      '每次行动只能用一次'
    );
  });

  it('周期性 cyclical: 2 more when the macro card lifts resources, 2 less when it lowers them', () => {
    const { state, me } = owning('海角航运');
    const [holding] = state.players[me].holdings;
    const flow = (macro: Parameters<typeof yearEndCashFlow>[2]) =>
      yearEndCashFlow(holding, state.players[me], macro);
    expect(flow('calm')).toBe(4);
    expect(flow('inflation')).toBe(6);
    expect(flow('cut')).toBe(6);
    expect(flow('hike')).toBe(2);
    expect(flow('boom')).toBe((4 + 2) * 2);
    expect(flow('recession')).toBe(0);
  });

  it('储量 reserves: 3 more when the macro card lifts resources', () => {
    const { state, me } = owning('北原石油');
    const [holding] = state.players[me].holdings;
    expect(yearEndCashFlow(holding, state.players[me], 'inflation')).toBe(8);
    expect(yearEndCashFlow(holding, state.players[me], 'calm')).toBe(5);
    expect(yearEndCashFlow(holding, state.players[me], 'hike')).toBe(5);
  });

  it('防御性 defensive: event cards cannot cut its cash flow, and it pays 1 more when any multiple falls', () => {
    const { state, me } = owning('清源水务', { riskMod: 2 });
    const [holding] = state.players[me].holdings;
    const flow = (macro: Parameters<typeof yearEndCashFlow>[2]) =>
      yearEndCashFlow(holding, state.players[me], macro);
    expect(flow('calm')).toBe(3);
    expect(flow('recession')).toBe(4);
    expect(flow('panic')).toBe(3);
    expect(flow('creditCrunch')).toBe(4);
    expect(flow('headwind-tech')).toBe(4);
  });

  it('财务杠杆 financial leverage: 1 more per debt marker, 2 at most', () => {
    const { state, me } = owning('长河电力');
    const flow = (debt: number) => {
      const seat = withPlayer(state, me, { debt }).players[me];
      return yearEndCashFlow(seat.holdings[0], seat, 'calm');
    };
    expect([flow(0), flow(1), flow(3)]).toEqual([3, 4, 5]);
  });

  it('行业整合 consolidation: 3 more cash when sold, and the multiple does not fall', () => {
    const { state, me, cardId } = owning('青山铜业');
    const next = act(state, { type: 'exit', cardId, mode: 'sell' });
    expect(next.players[me].cash).toBe(60 + 4 * 8 + 3);
    expect(next.multiples.resources).toBe(BASELINE.resources);
  });
});

describe('decline-stage skills', () => {
  it('壳资源 shell company: 3 more on liquidation, then an immediate purchase without a full portfolio', () => {
    const { state, me, cardId } = owning('旧日门户');
    const withCard = withHand(state, me, [companyId('蜂巢数据')]);
    const next = act(withCard, { type: 'exit', cardId, mode: 'liquidate' });
    expect(next.players[me].cash).toBe(60 + 4 + 3);
    expect(next.turn.stage.kind).toBe('swap');
    const bought = act(next, {
      type: 'acquire',
      cardId: companyId('蜂巢数据'),
    });
    expect(bought.players[me].holdings).toHaveLength(1);
    const sold = act(withCard, { type: 'exit', cardId, mode: 'sell' });
    expect(sold.turn.stage.kind).not.toBe('swap');
  });

  it('困境反转 turnaround: pay 10 in an operate action to stop the decline', () => {
    const { state, me, cardId } = owning('钟楼百货', { impairment: 1 });
    const fixed = operate(
      calmYear(state),
      { type: 'useSkill', cardId },
      { type: 'endOperate' }
    );
    expect(fixed.players[me].cash).toBe(50);
    expect(fixed.players[me].holdings[0]).toMatchObject({
      restructured: true,
      impairment: 1,
    });
    expect(endYear(fixed).players[me].holdings[0].impairment).toBe(1);
  });

  it('长尾需求 long tail: decline never takes its cash flow below 2', () => {
    const at3 = owning('旧票据行', { impairment: 1 });
    expect(
      endYear(calmYear(at3.state)).players[at3.me].holdings[0].impairment
    ).toBe(2);
    const at2 = owning('旧票据行', { impairment: 2 });
    expect(
      endYear(calmYear(at2.state)).players[at2.me].holdings[0].impairment
    ).toBe(2);
  });

  it('隐蔽资产 hidden assets: double liquidation value, in a default too', () => {
    const { state, me, cardId } = owning('旧港码头');
    expect(liquidationValue(state.players[me].holdings[0])).toBe(10);
    const next = act(state, { type: 'exit', cardId, mode: 'liquidate' });
    expect(next.players[me].cash).toBe(70);
    let broke = withHolding(calmYear(newGame(2)), 0, '旧港码头');
    broke = withHolding(broke, 0, '量子芽');
    broke = withPlayer(broke, 0, { cash: 0, debt: 4 });
    const waiting = passUntilSettlement(broke);
    expect(waiting.decision).toMatchObject({ kind: 'default', shortfall: 2 });
    const paid = act(waiting, { type: 'decideDefault', cardId });
    expect(paid.players[0].cash).toBe(-2 + 10);
  });
});

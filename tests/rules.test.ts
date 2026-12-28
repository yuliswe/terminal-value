import { companyOf } from '#src/game/cards';
import { BASELINE } from '#src/game/constants';
import { newHolding } from '#src/game/draft';
import {
  acquirePrice,
  currentCashFlow,
  debtCap,
  interestDue,
  liquidationValue,
  reinvestCost,
  riskOf,
  salePrice,
  terminalMultiple,
  yearEndCashFlow,
} from '#src/game/rules';
import { companyId, newGame, withHolding, withPlayer } from '#tests/helpers';

const card = (name: string) => companyOf(companyId(name));

describe('buying price', () => {
  it('reads the price strip at the industry multiple', () => {
    expect(
      acquirePrice({
        card: card('巨石搜索'),
        multiples: BASELINE,
        philosophies: {},
      })
    ).toBe(45);
  });

  it('stacks every discount and never goes below 1', () => {
    const price = acquirePrice({
      card: card('旧日门户'),
      multiples: BASELINE,
      philosophies: { valuation: 'intrinsic', picking: 'value' },
      illiquidity: true,
    });
    expect(price).toBe(1);
  });

  it('gives the value philosophy 10 off a mature company', () => {
    const price = acquirePrice({
      card: card('中原银行'),
      multiples: BASELINE,
      philosophies: { picking: 'value' },
    });
    expect(price).toBe(5 * 8 - 10);
  });

  it('lets low beta buy at the lower of the current and baseline multiple', () => {
    const hot = { ...BASELINE, consumer: 10 };
    expect(
      acquirePrice({ card: card('百年酱园'), multiples: hot, philosophies: {} })
    ).toBe(3 * 8);
  });
});

describe('company numbers', () => {
  it('adds growth and efficiency and subtracts impairment', () => {
    const state = withHolding(newGame(), 0, '蜂巢数据', {
      growth: 2,
      efficiency: 1,
      impairment: 1,
    });
    const [holding] = state.players[0].holdings;
    expect(currentCashFlow(holding, state.players[0])).toBe(2 + 2 + 1 - 1);
  });

  it('lowers risk by one when the growth track is full', () => {
    const holding = { ...newHolding(companyId('蜂巢数据'), 0), growth: 3 };
    expect(riskOf(holding)).toBe(1);
    expect(terminalMultiple(holding)).toBe(9);
  });

  it('counts vertical integration as an extra efficiency marker', () => {
    let state = withHolding(newGame(), 0, '绿洲光伏');
    const alone = currentCashFlow(
      state.players[0].holdings[0],
      state.players[0]
    );
    state = withHolding(state, 0, '北原石油');
    const paired = currentCashFlow(
      state.players[0].holdings[0],
      state.players[0]
    );
    expect(paired).toBe(alone + 1);
  });

  it('sells at the price base plus markers times the multiple', () => {
    const state = withHolding(newGame(), 0, '蜂巢数据', { growth: 3 });
    const price = salePrice({
      holding: state.players[0].holdings[0],
      seat: state.players[0],
      multiples: BASELINE,
    });
    expect(price).toBe((2 + 3) * 9);
  });

  it('doubles the liquidation value of hidden assets', () => {
    const holding = newHolding(companyId('旧港码头'), 0);
    expect(liquidationValue(holding)).toBe(10);
  });
});

describe('reinvestment cost', () => {
  it('makes the third marker on a network-effect company free', () => {
    const state = newGame();
    const holding = { ...newHolding(companyId('极点云'), 0), growth: 2 };
    expect(reinvestCost(holding, state.players[0], 0)).toBe(0);
  });

  it('takes 2 off the first marker of each action for a brand', () => {
    const state = newGame();
    const holding = newHolding(companyId('青柠美妆'), 0);
    expect(reinvestCost(holding, state.players[0], 0)).toBe(2);
    expect(reinvestCost(holding, state.players[0], 1)).toBe(4);
  });
});

describe('debt', () => {
  it('caps debt at mature and declining companies, plus leverage and a license', () => {
    let state = withHolding(newGame(), 0, '江南银行');
    state = withHolding(state, 0, '蜂巢数据');
    state = withPlayer(state, 0, {}, { financing: 'leverage' });
    expect(debtCap(state.players[0])).toBe(1 + 1 + 1);
  });

  it('doubles interest in a rate hike before the leverage cut', () => {
    const state = withPlayer(
      newGame(),
      0,
      { debt: 3 },
      { financing: 'leverage' }
    );
    expect(interestDue(state.players[0], 'hike')).toBe(3 * 2 - 2);
    expect(interestDue(state.players[0], 'calm')).toBe(1);
  });
});

describe('year-end cash flow', () => {
  it('pays nothing from resources companies in a recession', () => {
    const state = withHolding(newGame(), 0, '北原石油');
    const [holding] = state.players[0].holdings;
    expect(yearEndCashFlow(holding, state.players[0], 'recession')).toBe(0);
  });

  it('adds reserves before the commodity boom doubles the flow', () => {
    const state = withHolding(newGame(), 0, '北原石油');
    const [holding] = state.players[0].holdings;
    expect(yearEndCashFlow(holding, state.players[0], 'boom')).toBe(
      (5 + 3) * 2
    );
  });

  it('shields a defensive company and pays it 1 more when a multiple falls', () => {
    const state = withHolding(newGame(), 0, '清源水务');
    const [holding] = state.players[0].holdings;
    expect(yearEndCashFlow(holding, state.players[0], 'recession')).toBe(3 + 1);
  });
});

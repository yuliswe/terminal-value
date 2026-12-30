import { lastingEffects, moodText } from '#src/client/v3/board/macro';
import {
  cashFlowDetail,
  linkWork,
  purchaseDetail,
  riskDetail,
  terminalDetail,
} from '#src/client/v3/cards/companyDetail';
import { tokenSpots } from '#src/client/v3/score/tokenSpots';
import { companyNamed } from '#src/v3/cards';
import type { GameState } from '#src/v3/state';
import type { Holding } from '#src/v3/types';
import { toView } from '#src/v3/view';
import { give, scenario, withSides } from '#tests/v3/scenario';

function buying(state: GameState, name: string): string {
  const view = toView(state, 0);
  return purchaseDetail(view, companyNamed(name), view.players[0]).join('\n');
}

function valued(state: GameState, holding: Holding): string {
  const view = toView(state, 0);
  const owned = { holding, seat: view.players[0], playerIndex: 0 };
  return terminalDetail(view, owned).join('\n');
}

describe('the popup of a price', () => {
  it('shows the pricing base times the multiple', () => {
    const text = buying(scenario(2), '精工轴承');
    expect(text).toContain('定价基数 6 × 制造现在的倍数 ×7 = 42。');
    expect(text).toContain('现在没有折扣');
  });

  it('gives every cut a line and says when the floor is reached', () => {
    const state = scenario(2);
    withSides(state, 0, 'V');
    expect(buying(state, '精工轴承')).toContain('42 − 8 = 34。');
    withSides(state, 0, 'N', 'CON');
    state.multiples.I = 5;
    const text = buying(state, '精工轴承');
    for (const side of ['价值派', '内在价值派', '逆向派'])
      expect(text).toContain(`「${side}」：−`);
    expect(text).toContain('按最低价付 15');
  });
});

describe('what 溢价收购 and a flagship add to the popups', () => {
  it('reads the price a cell higher when the company is bought on the spot', () => {
    const state = scenario(2);
    const view = toView(state, 0);
    const lines = purchaseDetail(view, companyNamed('精工轴承'), view.players[0], true);
    expect(lines).toContain('定价基数 6 × 9 = 54。');
  });

  it('gives the link a line of its own in the cash flow and in the risk', () => {
    const state = scenario(2);
    const note = give(state, 0, '旧票据行');
    const trust = give(state, 0, '金石信托');
    give(state, 0, '汇通银行');
    const view = toView(state, 0);
    const [seat] = view.players;
    const flow = cashFlowDetail(view, companyNamed('旧票据行'), { holding: note, seat, playerIndex: 0 });
    expect(flow).toContain('汇通银行的联动 +2');
    const risk = riskDetail(view, companyNamed('旧票据行'), { holding: note, seat, playerIndex: 0 });
    expect(risk).toContain('汇通银行的联动 −1');
    expect(linkWork({ holding: trust, seat, playerIndex: 0 })).toMatchObject({ cash: 2 });
    const [, , bank] = seat.holdings;
    expect(linkWork({ holding: bank, seat, playerIndex: 0 })).toBeNull();
  });
});

describe('the popup of a terminal value', () => {
  it('shows the cash flow, its parts and ten less the risk', () => {
    const state = scenario(2);
    const car = give(state, 0, '驰远汽车', { growth: 1, efficiency: 1 });
    give(state, 0, '青柠电子厂');
    const text = valued(state, car);
    expect(text).toContain('当前现金流 11 ×（10 − 风险 2）= 88。');
    expect(text).toContain('11 = 牌面 4 + 成长 3 + 效率标记 2 + 配套 2。');
  });

  it('shows what dilution takes off, and a declining company by its liquidation', () => {
    const state = scenario(2);
    const axle = give(state, 0, '精工轴承', { diluted: true });
    expect(valued(state, axle)).toContain('倍数 −3：6 ×（8 − 3）= 30。');
    const shop = give(state, 0, '老街影楼', { diluted: true });
    expect(valued(state, shop)).toContain('减半');
    expect(valued(state, shop)).toContain('现在记 5 分');
  });
});

describe('the macro box', () => {
  it('names the risk appetite only when it is not the ordinary one', () => {
    expect(moodText(0)).toBe('');
    expect(moodText(1)).toContain('追捧');
    expect(moodText(-1)).toContain('避险');
  });

  it('lists only what earlier cards started', () => {
    const state = scenario(2);
    expect(lastingEffects(state)).toEqual([]);
    state.rate = 1;
    state.taxCredit = true;
    state.macro = 'hike';
    expect(lastingEffects(state)).toHaveLength(1);
    state.macro = 'calm';
    expect(lastingEffects(state)).toHaveLength(2);
  });
});

describe('the tokens on the score track', () => {
  it('stand at their scores when there is room', () => {
    expect(tokenSpots([0, 100, 200], 200)).toEqual([0, 50, 100]);
  });

  it('are pushed apart without passing one another or leaving the track', () => {
    const spots = tokenSpots([199, 200, 198, 200], 200);
    const inOrder = [spots[2], spots[0], spots[1], spots[3]];
    expect(inOrder.at(-1)!).toBeLessThanOrEqual(100);
    for (let i = 1; i < inOrder.length; i++)
      expect(inOrder[i] - inOrder[i - 1]).toBeGreaterThanOrEqual(7.5);
  });
});

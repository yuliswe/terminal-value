import { cashFlowOf, stageOf } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import {
  dealCompany,
  dealDriver,
  give,
  id,
  play,
  scenario,
  setMacro,
  settle,
  showInMarket,
  step,
  withSides,
} from '#tests/v3/scenario';

const reinvest = (state: GameState, name: string, more = {}): GameState =>
  step(state, { kind: 'reinvest', cardId: id(name), ...more });
const done = (state: GameState): GameState => step(state, { kind: 'finishReinvest' });

describe('fiscal settlement: income', () => {
  it('pays 1 interest for every 20 in hand, then the cash flows', () => {
    const start = scenario(2, 105);
    give(start, 0, '磐石软件');
    const state = settle(start);
    expect(state.players[0].cash).toBe(105 + 5 + 7);
    expect(state.players[1].cash).toBe(105 + 5);
    expect(state.year).toBe(3);
    expect(state.startIndex).toBe(1);
    expect(state.turn?.playerIndex).toBe(1);
    expect(state.players[0].usedSlots).toEqual([]);
    expect(state.players[0].holdings[0].age).toBe(2);
  });

  it('adds 分红派 and 浮存金 to the interest, and pays none in inflation or to 复利派', () => {
    const start = scenario(2, 100);
    give(start, 0, '泰和保险');
    withSides(start, 0, 'DVD');
    withSides(start, 1, 'CMP');
    const state = settle(structuredClone(start));
    expect(state.players[0].cash).toBe(100 + 5 + 4 + 3 + 6);
    expect(state.players[1].cash).toBe(100);
    setMacro(start, 'infl');
    expect(settle(start).players[0].cash).toBe(100 + 6);
  });

  it('pays 被动派 10 in a year without an operate action', () => {
    const start = scenario(2, 0);
    withSides(start, 0, 'PAS');
    withSides(start, 1, 'PAS');
    give(start, 1, '北辰游戏');
    const acted = play(
      start,
      { kind: 'pass', slot: 'operate' },
      { kind: 'endTurn' },
      { kind: 'useSkill', cardId: id('北辰游戏') },
      { kind: 'endTurn' }
    );
    const state = settle(acted);
    // A pass on the operate slot is not operating.
    expect(state.players[0].cash).toBe(10);
    // 10 from the skill, then 8 of cash flow after the impairment; having operated, no 10.
    expect(state.players[1].cash).toBe(10 + 8);
  });

  it('charges every order, double in a supply shock and double again for 分散派', () => {
    const start = scenario(2, 0);
    give(start, 0, '天枢精机', {
      orders: { energy: { supplier: 1, cardId: id('黑石煤业') } },
    });
    give(start, 1, '黑石煤业', { restructured: true });
    const plain = settle(structuredClone(start));
    expect(plain.players[0].cash).toBe(8 - 4);
    // 13 of cash flow, 2 for a table with two resource companies or fewer, 4 for the order.
    expect(plain.players[1].cash).toBe(13 + 2 + 4);
    withSides(start, 0, 'DIV');
    setMacro(start, 'supply');
    const shock = settle(start);
    expect(shock.players[0].cash).toBe(8 - 16);
    expect(shock.players[1].cash).toBe(13 + 2 + 8);
  });
});

describe('fiscal settlement: reinvestment', () => {
  it('asks each player with a company that can grow, and walks a cell a payment', () => {
    const start = scenario(2, 50);
    give(start, 0, '极点云');
    const asked = settle(start);
    expect(asked.pending[0]).toMatchObject({ kind: 'reinvest', playerIndex: 0 });
    // 2 interest, 3 of cash flow.
    expect(asked.players[0].cash).toBe(55);
    const paid = reinvest(asked, '极点云');
    expect(paid.players[0].cash).toBe(47);
    expect(paid.players[0].holdings[0].growth).toBe(1);
    expect(() => reinvest(paid, '极点云')).toThrow('cannot be reinvested');
    const state = done(paid);
    expect(state.year).toBe(3);
    expect(state.players[0].holdings[0]).toMatchObject({ stepsThisYear: 0, reinvestments: 0 });
  });

  it('leaves the company where it is when the player does not pay', () => {
    const start = scenario(2, 50);
    give(start, 0, '极点云');
    const state = done(settle(start));
    expect(state.players[0].holdings[0].growth).toBe(0);
    expect(state.players[0].cash).toBe(55);
  });

  it('walks a startup two cells for one payment in a chased year', () => {
    const start = scenario(2, 100);
    give(start, 0, '量子芽');
    setMacro(start, 'bull');
    const state = reinvest(settle(start), '量子芽');
    expect(state.players[0].holdings[0].growth).toBe(2);
    // 5 interest, −6 of cash flow, 14 of reinvestment.
    expect(state.players[0].cash).toBe(100 + 5 - 6 - 14);
  });

  it('stops the free second cell at an upgrade line that is not supplied', () => {
    const start = scenario(2, 100);
    give(start, 0, '微光芯片');
    setMacro(start, 'bull');
    const state = reinvest(settle(start), '微光芯片');
    expect(state.players[0].holdings[0].growth).toBe(1);
  });

  it('bars startups from reinvesting in a risk-off year', () => {
    const start = scenario(2, 100);
    give(start, 0, '量子芽');
    give(start, 0, '极点云');
    setMacro(start, 'panic');
    const asked = settle(start);
    expect(() => reinvest(asked, '量子芽')).toThrow('cannot be reinvested');
    expect(reinvest(asked, '极点云').players[0].holdings[1].growth).toBe(1);
  });

  it('lets 烧钱扩张 pay twice for two cells', () => {
    const start = scenario(2, 100);
    give(start, 0, '量子芽');
    give(start, 0, '江南银行');
    give(start, 0, '天枢精机');
    const state = reinvest(reinvest(settle(start), '量子芽'), '量子芽');
    expect(state.players[0].holdings[0].growth).toBe(2);
    expect(() => reinvest(state, '量子芽')).toThrow('cannot be reinvested');
  });

  it('waives the payment for 研发突破 and 首轮投入', () => {
    const start = scenario(2, 50);
    give(start, 0, '极点云', { freeReinvest: true });
    const state = reinvest(settle(start), '极点云');
    expect(state.players[0].cash).toBe(55);
    expect(state.players[0].holdings[0]).toMatchObject({ growth: 1, freeReinvest: false });
  });

  it('takes 4 off one young company’s payment for 技术外溢 and 12 off one payment for 复利派', () => {
    const start = scenario(2, 0);
    give(start, 0, '天枢精机');
    give(start, 0, '黑石煤业', { restructured: true });
    give(start, 0, '极点云');
    give(start, 0, '蜂巢数据');
    withSides(start, 0, 'CMP');
    const asked = settle(start);
    const cash = asked.players[0].cash;
    const first = reinvest(asked, '极点云', { spill: true, compound: true });
    // 8 less 4 less 12 is below the floor of 1.
    expect(first.players[0].cash).toBe(cash - 1);
    expect(() => reinvest(first, '蜂巢数据', { spill: true })).toThrow('No spillover');
    expect(() => reinvest(first, '蜂巢数据', { compound: true })).toThrow('No compounding');
    expect(reinvest(first, '蜂巢数据').players[0].cash).toBe(cash - 1 - 6);
  });

  it('refunds 精益 the loss of a year without reinvestment', () => {
    const start = scenario(2, 0);
    give(start, 0, '山野露营');
    give(start, 0, '青柠电子厂', { restructured: true });
    const asked = settle(start);
    // Cash flow −2 + 2 for the supplied need is 0: nothing to refund.
    expect(done(asked).players[0].cash).toBe(asked.players[0].cash);
    const losing = scenario(2, 40);
    give(losing, 0, '山野露营', { impairment: 1 });
    give(losing, 0, '青柠电子厂', { restructured: true });
    const loss = settle(losing);
    const before = loss.players[0].cash;
    expect(done(structuredClone(loss)).players[0].cash).toBe(before + 2);
    expect(reinvest(loss, '山野露营').players[0].cash).toBe(before - 12);
  });
});

describe('fiscal settlement: interest and default', () => {
  it('charges 1 plus the company’s risk a marker, and what is owed', () => {
    const start = scenario(2, 0);
    give(start, 0, '天枢精机', { debt: 1 });
    start.players[0].owed = 3;
    const state = settle(start);
    expect(state.players[0].cash).toBe(8 - 3 - 3);
    expect(state.players[0].owed).toBe(0);
  });

  it('has a player who cannot pay liquidate companies of their choice', () => {
    const start = scenario(2, 0);
    give(start, 0, '量子芽');
    give(start, 0, '启明基因');
    give(start, 0, '白桦林场', { restructured: true });
    const asked = done(settle(start));
    // −6 − 7 + 6, and 2 from the resources trait.
    expect(asked.players[0].cash).toBe(-5);
    expect(asked.pending[0]).toMatchObject({ kind: 'default', playerIndex: 0 });
    const state = step(asked, { kind: 'default', cardId: id('白桦林场') });
    expect(state.players[0].cash).toBe(-5 + 14);
    expect(state.players[0].exits).toBe(0);
    expect(state.players[0].holdings).toHaveLength(2);
    expect(state.year).toBe(3);
  });

  it('forgives what is still unpaid once everything is liquidated', () => {
    const start = scenario(2, 0);
    give(start, 0, '量子芽');
    start.players[0].owed = 20;
    const asked = done(settle(start));
    const state = step(asked, { kind: 'default', cardId: id('量子芽') });
    expect(state.players[0]).toMatchObject({ cash: 0, holdings: [] });
    expect(state.phase).toBe('playing');
  });
});

describe('fiscal settlement: decline, patents, brand and the market', () => {
  it('impairs declining companies until their cash flow is 0', () => {
    const start = scenario(2, 0);
    give(start, 0, '黑石煤业');
    give(start, 0, '枯水电站', { impairment: 2 });
    give(start, 0, '老街影楼', { impairment: 2 });
    give(start, 0, '回春堂药厂', { restructured: true });
    const state = settle(start);
    const [coal, hydro, studio, pharma] = state.players[0].holdings;
    expect(coal.impairment).toBe(1);
    // 枯水电站 goes from 1 to 0 and pays its owner 4 for the marker.
    expect(hydro.impairment).toBe(3);
    expect(cashFlowOf(state.players[0], hydro)).toBe(0);
    // 长尾需求: 9 − 4 = 5, and another marker would take it below 4.
    expect(studio.impairment).toBe(2);
    expect(pharma.impairment).toBe(0);
    const again = settle(state, 3);
    expect(again.players[0].holdings[1].impairment).toBe(3);
  });

  it('wears a patent marker off each year unless another company provides research', () => {
    const start = scenario(2, 0);
    give(start, 0, '仁济制药', { patents: 3 });
    const state = settle(structuredClone(start));
    expect(state.players[0].holdings[0].patents).toBe(2);
    // Its need is not supplied, so only the patent trait pays on top of 9.
    expect(state.players[0].cash).toBe(9 + 5);
    give(start, 0, '百草堂', { restructured: true });
    expect(settle(start).players[0].holdings[0].patents).toBe(3);
  });

  it('gives a consumer company a brand marker at its third and sixth settlement', () => {
    const start = scenario(2, 0);
    give(start, 0, '谷雨食品', { age: 2 });
    give(start, 0, '长青乳业', { age: 5, brandMarkers: 2, efficiency: 2 });
    const state = settle(start);
    expect(state.players[0].holdings[0]).toMatchObject({ age: 3, efficiency: 1, brandMarkers: 1 });
    expect(state.players[0].holdings[1]).toMatchObject({ age: 6, efficiency: 2, brandMarkers: 2 });
  });

  it('moves every multiple a cell towards its baseline, then lets market buying lift some', () => {
    const start = scenario(2, 0);
    start.multiples.T = 13;
    start.multiples.R = 3;
    start.market = [null, null, null, null];
    showInMarket(start, 0, '磐石软件');
    showInMarket(start, 1, '黑石煤业');
    showInMarket(start, 2, '金沙矿业');
    const kept = showInMarket(start, 3, '江南银行');
    start.macroDeck = ['calm'];
    start.macro = 'steady';
    const state = settle(start);
    // Two players: the three leftmost cards leave and each lifts its industry a cell.
    expect(state.multiples.T).toBe(13);
    expect(state.multiples.R).toBe(9);
    expect(state.multiples.F).toBe(7);
    expect(state.market[0]).toBe(kept);
    expect(state.market.every(cardId => cardId !== null)).toBe(true);
    expect(state.companyDiscard).toContain(id('磐石软件'));
  });

  it('replaces the milestone that has been face up longest', () => {
    const start = scenario(3, 0);
    const [oldest, newer] = start.milestoneRow;
    const state = settle(start);
    expect(state.milestoneRow[0]).toBe(newer);
    expect(state.milestoneRow).toHaveLength(2);
    expect(state.milestoneDiscard).toEqual([oldest]);
  });
});

describe('fiscal settlement: philosophies and hands', () => {
  it('has every player commit one tile to one side in years 1, 3 and 5', () => {
    const start = scenario(2, 0);
    const [tile] = start.players[1].tiles;
    const asked = settle(start, 1);
    expect(asked.pending[0]).toMatchObject({ kind: 'tile', playerIndex: 0 });
    const mine = asked.players[0].tiles[0];
    const first = step(asked, { kind: 'tile', tile: mine, side: sideOf(mine) });
    expect(first.pending[0]).toMatchObject({ kind: 'tile', playerIndex: 1 });
    const state = step(first, { kind: 'tile', tile, side: sideOf(tile) });
    expect(state.players[0].sides).toEqual([sideOf(mine)]);
    expect(state.year).toBe(2);
    expect(settle(state, 2).year).toBe(3);
  });

  it('discards the company cards a new philosophy rules out for good', () => {
    const start = scenario(2, 0);
    start.players[0].tiles = ['pick', 'fin', 'val'];
    const coal = dealCompany(start, 0, '黑石煤业');
    const state = step(settle(start, 1), { kind: 'tile', tile: 'pick', side: 'G' });
    expect(state.players[0].hand).toEqual([]);
    expect(state.companyDiscard).toContain(coal);
  });

  it('cuts hands down to six cards, four for 分红派', () => {
    const start = scenario(2, 0);
    const cards = ['wc', 'wc', 'dd', 'dd', 'div', 'div', 'rnd'].map(type =>
      dealDriver(start, 0, type as 'wc')
    );
    const asked = settle(start);
    expect(asked.pending[0]).toMatchObject({ kind: 'discard', playerIndex: 0, count: 1 });
    expect(() => step(asked, { kind: 'discard', cardIds: [] })).toThrow('exactly 1');
    const state = step(asked, { kind: 'discard', cardIds: [cards[6]] });
    expect(state.players[0].hand).toHaveLength(6);
    expect(state.driverDiscard).toContain(cards[6]);
    const frugal = scenario(2, 0);
    withSides(frugal, 0, 'DVD');
    for (const type of ['wc', 'wc', 'dd', 'dd', 'div'] as const) dealDriver(frugal, 0, type);
    expect(settle(frugal).pending[0]).toMatchObject({ kind: 'discard', count: 1 });
  });

  it('ends the game after the tenth settlement without a new macro card', () => {
    const start = scenario(2, 100);
    const macros = start.macroDeck.length;
    const state = settle(start, 10);
    expect(state.phase).toBe('finished');
    expect(state.year).toBe(10);
    expect(state.macroDeck).toHaveLength(macros);
    expect(state.players[0].cash).toBe(105);
  });

  it('matures a growth company through settlement payments alone', () => {
    const start = scenario(2, 100);
    give(start, 0, '蜂巢数据');
    give(start, 0, '天枢精机');
    const one = done(reinvest(settle(start), '蜂巢数据'));
    one.macroDeck.push(one.macro);
    one.macro = 'calm';
    const two = reinvest(settle(one, 3), '蜂巢数据');
    expect(stageOf(two.players[0].holdings[0])).toBe('M');
  });
});

function sideOf(tile: string): 'L' {
  const sides: Record<string, string> = {
    fin: 'L', pick: 'G', val: 'N', port: 'FOC', pace: 'LONG', cycle: 'CON', ops: 'ACT', pay: 'DVD',
  };
  return sides[tile] as 'L';
}

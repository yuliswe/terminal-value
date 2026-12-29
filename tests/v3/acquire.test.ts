import {
  dealCompany,
  dealDriver,
  give,
  id,
  play,
  scenario,
  sellToBank,
  setMacro,
  showInMarket,
  step,
  withSides,
} from '#tests/v3/scenario';
import { hostileFloor, pillMarkersFor } from '#src/v3/acquire';
import { applyAction } from '#src/v3/game';
import { legalOptions } from '#src/v3/options';
import { liquidationValue } from '#src/v3/rules';
import { newTurn } from '#src/v3/state';
import type { GameState } from '#src/v3/state';
import type { Holding } from '#src/v3/types';

function buy(state: GameState, name: string, illiquidity = false): GameState {
  return step(state, { kind: 'acquire', cardId: id(name), illiquidity });
}

describe('acquiring from hand', () => {
  it('pays the price on the strip, locks the company and lifts the multiple a cell', () => {
    const start = scenario();
    dealCompany(start, 0, '微光芯片');
    const state = buy(start, '微光芯片');
    const [holding] = state.players[0].holdings;
    // 4 × 9 = 36, then the signing bonus of 5.
    expect(state.players[0].cash).toBe(100 - 36 + 5);
    expect(holding).toMatchObject({ isNew: true, pricePaid: 36, paid: 36, age: 0 });
    expect(state.multiples.T).toBe(11);
    expect(state.players[0].hand).toEqual([]);
    expect(state.players[0].acquiredThisYear).toBe(true);
    expect(() => step(state, { kind: 'sell', cardId: holding.cardId })).toThrow();
  });

  it('draws two cards for 尽调', () => {
    const start = scenario();
    dealCompany(start, 0, '磐石软件');
    expect(buy(start, '磐石软件').players[0].hand).toHaveLength(2);
  });

  it('waives this year’s reinvestment for 首轮投入', () => {
    const start = scenario();
    dealCompany(start, 0, '量子芽');
    expect(buy(start, '量子芽').players[0].holdings[0].freeReinvest).toBe(true);
  });

  it('lifts the multiple a second cell for 造势', () => {
    const start = scenario();
    dealCompany(start, 0, '巨石搜索');
    expect(buy(start, '巨石搜索').multiples.T).toBe(13);
  });

  it('takes a market card unopposed for 捡漏', () => {
    const start = scenario();
    dealCompany(start, 0, '枯水电站');
    const wanted = showInMarket(start, 2, '磐石软件');
    const asked = buy(start, '枯水电站');
    expect(asked.pending[0]).toMatchObject({ kind: 'pickMarket', playerIndex: 0 });
    const state = step(asked, { kind: 'pickMarket', marketIndex: 2 });
    expect(state.players[0].hand).toEqual([wanted]);
    expect(step(asked, { kind: 'pickMarket', marketIndex: null }).players[0].hand).toEqual([]);
  });

  it('issues debt at once for 授信, on any company with room', () => {
    const start = scenario();
    dealCompany(start, 0, '安居按揭');
    const asked = buy(start, '安居按揭');
    expect(asked.pending[0]).toMatchObject({ kind: 'lender' });
    const state = step(asked, { kind: 'lender', cardId: id('安居按揭') });
    expect(state.players[0].holdings[0].debt).toBe(1);
    expect(state.players[0].cash).toBe(100 - 42 + 20);
    expect(state.players[0].usedSlots).toEqual(['acquire']);
  });

  it('skips 授信 in a credit crunch', () => {
    const start = scenario();
    setMacro(start, 'credit');
    dealCompany(start, 0, '安居按揭');
    expect(buy(start, '安居按揭').pending).toEqual([]);
  });

  it('pays 3 for each supplied need the new company is part of', () => {
    const needing = scenario();
    give(needing, 0, '金沙矿业');
    dealCompany(needing, 0, '谷雨食品');
    expect(buy(needing, '谷雨食品').players[0].cash).toBe(100 - 49 + 3);

    const supplying = scenario();
    give(supplying, 0, '谷雨食品');
    give(supplying, 0, '野莓茶饮');
    dealCompany(supplying, 0, '沃土化肥');
    // 2 × 7 = 14, and it supplies ore to two companies.
    expect(buy(supplying, '沃土化肥').players[0].cash).toBe(100 - 14 + 6);
  });

  it('pays half the printed cash flow, rounded up, for 预分红', () => {
    const start = scenario();
    dealCompany(start, 0, '仁济制药');
    const state = buy(start, '仁济制药');
    expect(state.players[0].cash).toBe(100 - 63 + 5);
    expect(state.players[0].holdings[0].patents).toBe(3);
  });

  it('holds five companies at most', () => {
    const start = scenario();
    for (const name of ['磐石软件', '天枢精机', '黑石煤业', '江南银行', '西岭电网'])
      give(start, 0, name);
    dealCompany(start, 0, '微光芯片');
    expect(() => buy(start, '微光芯片')).toThrow('no room');
    withSides(start, 0, 'DIV');
    expect(buy(start, '微光芯片').players[0].holdings).toHaveLength(6);
  });

  it('applies the philosophy bans', () => {
    const start = scenario();
    dealCompany(start, 0, '黑石煤业');
    dealCompany(start, 0, '微光芯片');
    const growth = structuredClone(start);
    withSides(growth, 0, 'G');
    expect(() => buy(growth, '黑石煤业')).toThrow('philosophy');
    const value = structuredClone(start);
    withSides(value, 0, 'V');
    expect(() => buy(value, '微光芯片')).toThrow('philosophy');
    const momentum = structuredClone(start);
    withSides(momentum, 0, 'MOM');
    momentum.multiples.T = 7;
    expect(() => buy(momentum, '微光芯片')).toThrow('philosophy');
    const contrarian = structuredClone(start);
    withSides(contrarian, 0, 'CON');
    contrarian.multiples.T = 11;
    expect(buy(contrarian, '微光芯片').players[0].holdings).toHaveLength(1);
    contrarian.multiples.T = 13;
    expect(() => buy(contrarian, '微光芯片')).toThrow('philosophy');
  });

  it('stacks discounts down to half the strip price, rounded up', () => {
    const start = scenario();
    dealCompany(start, 0, '铁马车桥');
    withSides(start, 0, 'V', 'N', 'CON');
    start.multiples.I = 5;
    // 1 × 5 = 5; value 6 off, margin of safety 1 off, contrarian 14 off: the floor is 3.
    expect(buy(start, '铁马车桥').players[0].cash).toBe(100 - 3);
  });

  it('takes the price base off with 流动性折价, which is discarded', () => {
    const start = scenario();
    dealCompany(start, 0, '磐石软件');
    const card = dealDriver(start, 0, 'illiq');
    const state = buy(start, '磐石软件', true);
    expect(state.players[0].cash).toBe(100 - (54 - 6));
    expect(state.driverDiscard).toContain(card);
    expect(() => buy(scenarioWith('磐石软件'), '磐石软件', true)).toThrow('driver');
  });

  it('pays 小满咖啡 when another player buys into its industry', () => {
    const start = scenario();
    give(start, 1, '小满咖啡');
    give(start, 1, '金沙矿业');
    give(start, 1, '磐石软件');
    dealCompany(start, 0, '谷雨食品');
    expect(buy(start, '谷雨食品').players[1].cash).toBe(103);
  });

  it('pays 顺势派 8 for buying above the baseline', () => {
    const start = scenario();
    withSides(start, 0, 'MOM');
    start.multiples.T = 11;
    dealCompany(start, 0, '微光芯片');
    expect(buy(start, '微光芯片').players[0].cash).toBe(100 - 44 + 5 + 8);
  });
});

function scenarioWith(name: string): GameState {
  const state = scenario();
  dealCompany(state, 0, name);
  return state;
}

describe('hostile takeovers', () => {
  /** 磐石软件 in front of player 2, tech one cell under its baseline, the card in hand. */
  function target(changes: Partial<Holding> = {}): GameState {
    const state = scenario(2, 200);
    give(state, 1, '磐石软件', changes);
    state.multiples.T = 7;
    dealDriver(state, 0, 'raid');
    return state;
  }
  const offerOn = (state: GameState, name: string, amount: number): GameState =>
    step(state, { kind: 'hostile', owner: 1, cardId: id(name), offer: amount });
  const offer = (state: GameState, amount: number): GameState =>
    offerOn(state, '磐石软件', amount);
  const refuse = (state: GameState): GameState =>
    step(state, { kind: 'takeover', accept: false });
  /** The same player gets the acquire action and a card again. */
  function again(state: GameState): GameState {
    const later = structuredClone(state);
    later.players[0].usedSlots = [];
    later.turn = newTurn(0);
    dealDriver(later, 0, 'raid');
    return later;
  }

  it('need a 恶意收购 card, which is discarded whatever the owner answers', () => {
    const without = target();
    const [card] = without.players[0].hand;
    without.players[0].hand = [];
    expect(() => offer(without, 66)).toThrow('driver card');
    const asked = offer(target(), 66);
    expect(asked.players[0].hand).toEqual([]);
    expect(asked.driverDiscard).toEqual([card]);
    expect(asked.players[0].usedSlots).toEqual(['acquire']);
    expect(refuse(asked).driverDiscard).toEqual([card]);
  });

  it('need the industry multiple below its baseline when the card is played', () => {
    const level = target();
    level.multiples.T = 9;
    expect(() => offer(level, 200)).toThrow('below its baseline');
    const lowered = structuredClone(level);
    lowered.bases.T = 11;
    expect(offer(lowered, 78).pending[0]).toMatchObject({ kind: 'takeover' });
  });

  it('need an offer of the sale base at the multiple two cells up', () => {
    // Sale base 6, tech at ×7, so two cells up is ×11.
    expect(() => offer(target(), 65)).toThrow('minimum');
    expect(offer(target(), 66).pending[0]).toMatchObject({
      kind: 'takeover',
      playerIndex: 1,
      attacker: 0,
      offer: 66,
    });
    expect(() => offer(target(), 201)).toThrow('Not enough cash');
  });

  it('force another pill marker for every two sale bases above the minimum, three at most', () => {
    const forced = (amount: number): number => {
      const [decision] = offer(target(), amount).pending;
      return decision.kind === 'takeover' ? decision.pillMarkers : 0;
    };
    expect([66, 77, 78, 89, 90, 200].map(forced)).toEqual([1, 1, 2, 2, 3, 3]);
  });

  it('count a sale base of 0 as 1 for the minimum and for the step', () => {
    const start = scenario(2, 200);
    const coal = give(start, 1, '黑石煤业', { impairment: 3 });
    start.multiples.R = 5;
    const [, owner] = start.players;
    expect(hostileFloor(start, owner, coal)).toBe(9);
    const markers = [9, 10, 11, 13, 100].map(amount =>
      pillMarkersFor(start, owner, coal, amount)
    );
    expect(markers).toEqual([1, 1, 2, 3, 3]);
  });

  it('are offered at each of the three levels, only with the card in hand', () => {
    const offers = (state: GameState): number[] =>
      legalOptions(state).flatMap(({ action }) =>
        action.kind === 'hostile' ? [action.offer] : []
      );
    const start = target();
    expect(offers(start)).toEqual([66, 78, 90]);
    start.players[0].cash = 80;
    expect(offers(start)).toEqual([66, 78]);
    start.players[0].hand = [];
    expect(offers(start)).toEqual([]);
  });

  it('only reach mature and declining companies held through a settlement', () => {
    expect(() => offer(target({ age: 0, isNew: true }), 100)).toThrow('settlement');
    const young = target();
    give(young, 1, '极点云');
    expect(() => offerOn(young, '极点云', 150)).toThrow('mature');
  });

  it('hand the company over when the owner accepts, which is no exit', () => {
    const start = target({ debt: 1, efficiency: 1, diluted: true });
    give(start, 0, '绿洲存储', {
      orders: { equip: { supplier: 1, cardId: id('天枢精机') } },
    });
    give(start, 1, '天枢精机');
    give(start, 1, '邮路代办');
    // An efficiency marker lifts the sale base to 8, so the floor is 8 × 11 = 88.
    expect(() => offer(start, 87)).toThrow('minimum');
    const state = play(offer(start, 110), { kind: 'takeover', accept: true });
    const moved = state.players[0].holdings.find(h => h.cardId === id('磐石软件'));
    expect(moved).toMatchObject({
      isNew: true,
      age: 0,
      pricePaid: 110,
      debt: 0,
      efficiency: 1,
      diluted: true,
      pillMarkers: 0,
    });
    expect(state.players[0].cash).toBe(90);
    // Neither an exit marker nor the 5 cash of 残值.
    expect(state.players[1].cash).toBe(200 + 110 - 20);
    expect(state.players[1].exits).toBe(0);
    expect(state.multiples.T).toBe(9);
  });

  it('count for 重置成本 only up to the lowest offer that was possible', () => {
    const start = scenario(2, 200);
    give(start, 1, '河西水泥');
    start.multiples.I = 5;
    dealDriver(start, 0, 'raid');
    // Sale base 2, two cells above ×5.
    const [target] = start.players[1].holdings;
    expect(hostileFloor(start, start.players[1], target)).toBe(18);
    const won = (offer: number): number => {
      const [buyer] = play(
        start,
        { kind: 'hostile', owner: 1, cardId: id('河西水泥'), offer },
        { kind: 'takeover', accept: true }
      ).players;
      expect(buyer.holdings[0]).toMatchObject({ pricePaid: offer, paid: offer });
      return liquidationValue(buyer, buyer.holdings[0]);
    };
    expect(won(30)).toBe(18);
    expect(won(18)).toBe(18);
  });

  it('return the orders in both directions', () => {
    const start = target();
    give(start, 1, '天枢精机', {
      orders: { energy: { supplier: 0, cardId: id('黑石煤业') } },
    });
    give(start, 0, '黑石煤业');
    give(start, 0, '绿洲存储', {
      orders: { equip: { supplier: 1, cardId: id('天枢精机') } },
    });
    start.multiples.I = 5;
    const state = play(offerOn(start, '天枢精机', 120), {
      kind: 'takeover',
      accept: true,
    });
    for (const holding of state.players[0].holdings) expect(holding.orders).toEqual({});
  });

  it('leave the company where it is under a poison pill, and move no cash', () => {
    const state = refuse(offer(target({ diluted: true }), 90));
    expect(state.players[1].holdings[0]).toMatchObject({ diluted: true, pillMarkers: 3 });
    expect(state.players.map(player => player.cash)).toEqual([200, 200]);
    expect(state.multiples.T).toBe(7);
    expect(state.players[0].usedSlots).toEqual(['acquire']);
  });

  it('cannot be repeated until every pill marker is gone', () => {
    const pilled = again(refuse(offer(target(), 78)));
    const [holding] = pilled.players[1].holdings;
    expect(() => offer(pilled, 90)).toThrow('poison pill');
    holding.pillMarkers = 1;
    expect(() => offer(pilled, 90)).toThrow('poison pill');
    holding.pillMarkers = 0;
    expect(offer(pilled, 90).pending[0]).toMatchObject({ pillMarkers: 3 });
  });

  it('owe what the offer and the cash on hand cannot repay', () => {
    const start = target();
    give(start, 1, '白桦林场', { debt: 1 });
    start.multiples.R = 5;
    start.players[1].cash = 4;
    // Sale base 1 at ×9.
    const state = play(offerOn(start, '白桦林场', 9), { kind: 'takeover', accept: true });
    expect(state.players[1].cash).toBe(0);
    expect(state.players[1].owed).toBe(7);
  });

  it('respect the bidder’s philosophy bans and holding limit', () => {
    const growth = target();
    give(growth, 1, '黑石煤业');
    growth.multiples.R = 5;
    withSides(growth, 0, 'G');
    expect(() => offerOn(growth, '黑石煤业', 100)).toThrow('philosophy');
    const momentum = target();
    withSides(momentum, 0, 'MOM');
    expect(() => offer(momentum, 66)).toThrow('philosophy');
    const full = target();
    for (const name of ['巨石搜索', '天枢精机', '黑石煤业', '江南银行', '西岭电网'])
      give(full, 0, name);
    expect(() => offer(full, 66)).toThrow('no room');
  });

  it('take no discount and trigger no acquire effect', () => {
    const start = target();
    withSides(start, 0, 'V', 'N', 'CON');
    const state = play(offer(start, 66), { kind: 'takeover', accept: true });
    expect(state.players[0].cash).toBe(200 - 66);
    // 磐石软件 draws two cards when it is bought from hand.
    expect(state.players[0].hand).toEqual([]);
  });

  it('are not the purchase an exit allows, which is from hand only', () => {
    const start = target();
    withSides(start, 0, 'K');
    give(start, 0, '天枢精机');
    dealCompany(start, 0, '微光芯片');
    const sold = sellToBank(start, id('天枢精机'));
    expect(sold.turn?.freeAcquire).toBe(true);
    expect(() => offer(sold, 66)).toThrow('already taken your action');
    const kinds = new Set(legalOptions(sold).map(option => option.action.kind));
    expect(kinds.has('acquire')).toBe(true);
    expect(kinds.has('hostile')).toBe(false);
  });
});

describe('swapping a 恶意收购 card for another driver card', () => {
  it('takes no action, and works as often as there are cards', () => {
    const start = scenario();
    const raids = [dealDriver(start, 0, 'raid'), dealDriver(start, 0, 'raid')];
    // The cards to come, the next one last; none of them the third 恶意收购.
    start.driverDeck = start.driverDeck.filter(card => !card.includes('raid'));
    const [second, first] = start.driverDeck.slice(-2);
    const once = step(start, { kind: 'discardRaid' });
    expect(once.players[0].hand).toEqual([raids[1], first]);
    expect(once.driverDiscard).toEqual([raids[0]]);
    expect(once.turn?.slot).toBeNull();
    expect(once.players[0].usedSlots).toEqual([]);
    const twice = step(once, { kind: 'discardRaid' });
    expect(twice.players[0].hand).toEqual([first, second]);
    expect(() => step(twice, { kind: 'discardRaid' })).toThrow('driver card');
  });

  it('can still be done after the action, and cannot be undone', () => {
    const start = scenario();
    dealDriver(start, 0, 'raid');
    const swapped = play(start, { kind: 'pass', slot: 'exit' }, { kind: 'discardRaid' });
    expect(swapped.canUndo).toBe(false);
    expect(() => applyAction(swapped, 0, { kind: 'undo' })).toThrow('Nothing');
  });

  it('is only for the player whose turn it is, with no decision open', () => {
    const start = scenario();
    dealDriver(start, 1, 'raid');
    expect(() => applyAction(start, 1, { kind: 'discardRaid' })).toThrow('Not your turn');
    dealDriver(start, 0, 'raid');
    const drawing = step(start, { kind: 'researchDeck' });
    expect(() => step(drawing, { kind: 'discardRaid' })).toThrow('waiting');
  });
});

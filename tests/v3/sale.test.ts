import { applyAction } from '#src/v3/game';
import type { Action } from '#src/v3/game';
import { legalOptions } from '#src/v3/options';
import { askOf, liquidationValue, milestoneMet, scoreOf } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import type { ActionSlot } from '#src/v3/types';
import {
  dealCompany,
  dealDriver,
  give,
  id,
  play,
  scenario,
  sellToBank,
  setMacro,
  step,
  withSides,
} from '#tests/v3/scenario';

const announce = (state: GameState, name: string, controlPremium = false): GameState =>
  step(state, { kind: 'sell', cardId: id(name), controlPremium });
const offer = (amount: number | null): Action => ({ kind: 'offer', amount });
const pick = (buyer: number | null): Action => ({ kind: 'pickOffer', buyer });

/** 磐石软件 for sale: sale base 6 at ×9, so an ask of 54 and at most 78. */
function forSale(players = 2, cash = 200): GameState {
  const state = scenario(players, cash);
  give(state, 0, '磐石软件');
  return state;
}

describe('the ask', () => {
  const askFor = (state: GameState, name: string, premium = false): number => {
    const [seat] = state.players;
    const holding = seat.holdings.find(held => held.cardId === id(name))!;
    return askOf(state, seat, holding, premium);
  };

  it('is everything the bank pays for the sale', () => {
    const state = forSale();
    expect(askFor(state, '磐石软件')).toBe(54);
    expect(askFor(state, '磐石软件', true)).toBe(66);
    withSides(state, 0, 'SHORT');
    expect(askFor(state, '磐石软件')).toBe(60);
    give(state, 0, '邮路代办');
    expect(askFor(state, '磐石软件')).toBe(65);
    // 残值 is for the other companies only.
    expect(askFor(state, '邮路代办')).toBe(3 * 7 + 6);
  });

  it('counts the cash of an exit skill and of 上市潮', () => {
    const state = scenario();
    give(state, 0, '立方代工');
    give(state, 0, '天枢精机');
    expect(askFor(state, '立方代工')).toBe(49 + 6);
    setMacro(state, 'ipo');
    expect(askFor(state, '立方代工')).toBe(49 + 6 + 6);
    expect(askFor(state, '天枢精机')).toBe(8 * 7);
  });

  it('is exactly what a sale to the bank brings, before the debts', () => {
    for (const debt of [0, 1]) {
      const state = forSale();
      state.players[0].holdings[0].debt = debt;
      give(state, 0, '邮路代办');
      withSides(state, 0, 'SHORT');
      const ask = askFor(state, '磐石软件');
      expect(sellToBank(state, id('磐石软件')).players[0].cash).toBe(200 + ask - 20 * debt);
    }
  });
});

describe('who is asked for an offer', () => {
  const asked = (state: GameState): number | null => {
    const [decision] = announce(state, '磐石软件').pending;
    return decision?.kind === 'offer' ? decision.playerIndex : null;
  };

  it('is everyone who could buy it, clockwise', () => {
    const [decision] = announce(forSale(4), '磐石软件').pending;
    expect(decision).toEqual({
      kind: 'offer',
      playerIndex: 1,
      seller: 0,
      cardId: id('磐石软件'),
      ask: 54,
      most: 54 + 24,
      queue: [2, 3],
      offers: [],
    });
  });

  it('is not somebody without the cash, the room, the slot or the disc', () => {
    const poor = forSale();
    poor.players[1].cash = 54;
    expect(asked(poor)).toBeNull();
    poor.players[1].cash = 55;
    expect(asked(poor)).toBe(1);

    const full = forSale();
    for (const name of ['天枢精机', '黑石煤业', '江南银行', '西岭电网', '四方包装'])
      give(full, 1, name);
    expect(asked(full)).toBeNull();
    withSides(full, 1, 'DIV');
    expect(asked(full)).toBe(1);

    const slots = (...used: ActionSlot[]): number | null => {
      const state = forSale();
      state.players[1].usedSlots = used;
      return asked(state);
    };
    expect(slots('acquire')).toBeNull();
    expect(slots('research', 'operate', 'exit')).toBeNull();
    expect(slots('research', 'operate')).toBe(1);
  });

  it('is not somebody whose philosophy forbids the company', () => {
    const state = scenario(2, 200);
    give(state, 0, '黑石煤业');
    withSides(state, 1, 'G');
    expect(announce(state, '黑石煤业').pending).toEqual([]);
    const momentum = forSale();
    momentum.multiples.T = 7;
    withSides(momentum, 1, 'MOM');
    expect(asked(momentum)).toBeNull();
  });

  it('is nobody in the last action, nor for a liquidation', () => {
    const state = forSale();
    state.trigger = 1;
    const sold = announce(state, '磐石软件');
    expect(sold.pending).toEqual([]);
    expect(sold.players[0].cash).toBe(254);
    const out = step(forSale(), { kind: 'liquidate', cardId: id('磐石软件') });
    expect(out.pending).toEqual([]);
  });

  it('shows on the option, so the player can be warned', () => {
    const flags = (state: GameState) =>
      legalOptions(state).flatMap(({ action }) =>
        action.kind === 'sell' ? [action.asks] : []
      );
    expect(flags(forSale())).toEqual([true]);
    expect(flags(forSale(2, 54))).toEqual([undefined]);
    // Sending the flag back changes nothing.
    const sent = step(forSale(2, 54), { kind: 'sell', cardId: id('磐石软件'), asks: true });
    expect(sent.players[0].exits).toBe(1);
  });
});

describe('making and taking offers', () => {
  it('takes whole numbers above the ask, up to four sale bases more', () => {
    const asked = announce(forSale(), '磐石软件');
    for (const wrong of [54, 79, 60.5]) expect(() => step(asked, offer(wrong))).toThrow('An offer is');
    expect(step(asked, offer(55)).pending[0]).toMatchObject({ kind: 'pickOffer' });
    expect(step(asked, offer(78)).pending[0]).toMatchObject({ kind: 'pickOffer' });
    expect(legalOptions(asked).map(({ action }) => action)).toEqual(
      [null, 55, 66, 78].map(offer)
    );
  });

  it('allows at least 10 above the ask, and never more than the bidder has', () => {
    const small = scenario(2, 200);
    give(small, 0, '沃土化肥');
    // Sale base 2 at ×7.
    expect(announce(small, '沃土化肥').pending[0]).toMatchObject({ ask: 14, most: 24 });
    small.players[1].cash = 17;
    expect(announce(small, '沃土化肥').pending[0]).toMatchObject({ ask: 14, most: 17 });
  });

  it('lets a later offer be lower, and the seller choose any of them or the bank', () => {
    const asked = play(announce(forSale(4), '磐石软件'), offer(70), offer(null), offer(60));
    expect(asked.pending[0]).toEqual({
      kind: 'pickOffer',
      playerIndex: 0,
      cardId: id('磐石软件'),
      ask: 54,
      offers: [
        { playerIndex: 1, amount: 70 },
        { playerIndex: 3, amount: 60 },
      ],
    });
    expect(() => step(asked, pick(2))).toThrow('no offer');
    expect(step(asked, pick(3)).players.map(player => player.cash)).toEqual([260, 200, 200, 140]);
    const bank = step(asked, pick(null));
    expect(bank.players.map(player => player.cash)).toEqual([254, 200, 200, 200]);
    expect(bank.multiples.T).toBe(7);
    expect(bank.players[0].exits).toBe(1);
    expect(bank.companyDiscard).toContain(id('磐石软件'));
  });

  it('goes to the bank without another question when nobody offers', () => {
    const state = play(announce(forSale(3), '磐石软件'), offer(null), offer(null));
    expect(state.pending).toEqual([]);
    expect(state.players[0]).toMatchObject({ cash: 254, exits: 1, holdings: [] });
  });

  it('cannot be taken back once somebody was asked', () => {
    const state = forSale();
    state.checkpoint = JSON.stringify(state);
    const sold = play(announce(state, '磐石软件'), offer(null));
    expect([sold.canUndo, sold.canRestart]).toEqual([false, false]);
    state.players[1].cash = 10;
    expect(announce(state, '磐石软件').canUndo).toBe(true);
  });

  it('plays 控制权溢价 with the announcement', () => {
    const state = forSale();
    dealDriver(state, 0, 'ctrl');
    const asked = announce(state, '磐石软件', true);
    expect(asked.players[0].hand).toEqual([]);
    expect(asked.pending[0]).toMatchObject({ ask: 66 });
    expect(play(asked, offer(null)).players[0].cash).toBe(266);
  });
});

describe('a sale to another player', () => {
  it('moves the company with its markers, less debts and orders', () => {
    const state = forSale();
    const [holding] = state.players[0].holdings;
    Object.assign(holding, { debt: 1, diluted: true, efficiency: 2, age: 4, riskMod: -1 });
    const customer = give(state, 1, '脉搏手环');
    customer.orders.parts = { supplier: 0, cardId: id('磐石软件') };
    const sold = play(announce(state, '磐石软件'), offer(100 - 6), pick(1));
    // Efficiency makes the sale base 10, so the ask is 90 and 94 is the offer.
    expect(sold.players.map(player => player.cash)).toEqual([200 + 94 - 20, 200 - 94]);
    const bought = sold.players[1].holdings.at(-1)!;
    expect(bought).toMatchObject({
      cardId: id('磐石软件'),
      debt: 0,
      diluted: true,
      efficiency: 2,
      riskMod: -1,
      isNew: true,
      age: 0,
      pricePaid: 94,
      ask: 90,
      paid: 90,
      orders: {},
    });
    expect(sold.players[1].holdings[0].orders).toEqual({});
  });

  it('leaves the multiple and gives no exit marker, no 残值 on top and no discount', () => {
    const state = forSale();
    give(state, 0, '邮路代办');
    withSides(state, 1, 'V');
    const sold = play(announce(state, '磐石软件'), offer(60), pick(1));
    expect(sold.multiples.T).toBe(9);
    expect(sold.players[0]).toMatchObject({ exits: 0, cash: 260 });
    expect(sold.players[1].cash).toBe(140);
    expect(sold.companyDiscard).not.toContain(id('磐石软件'));
  });

  it('uses the buyer’s 收购 and a disc, so they have one turn fewer this year', () => {
    const sold = play(announce(forSale(), '磐石软件'), offer(60), pick(1), { kind: 'endTurn' });
    expect(sold.players[1]).toMatchObject({ usedSlots: ['acquire'], acquiredThisYear: true });
    const order: number[] = [];
    let state = sold;
    const slots: ActionSlot[] = ['research', 'operate', 'finance'];
    while (state.phase === 'playing' && state.year === 1 && state.turn) {
      const { playerIndex } = state.turn;
      order.push(playerIndex);
      const used = state.players[playerIndex].usedSlots;
      const slot = slots.find(free => !used.includes(free))!;
      state = play(state, { kind: 'pass', slot }, { kind: 'endTurn' });
    }
    expect(order).toEqual([1, 0, 1, 0]);
  });

  it('locks the company as a purchase from hand does, and fires no 收购时 effect', () => {
    const state = forSale();
    const deck = state.driverDeck.length;
    const sold = play(announce(state, '磐石软件'), offer(60), pick(1), { kind: 'endTurn' });
    expect(sold.driverDeck).toHaveLength(deck);
    expect(() => step(sold, { kind: 'liquidate', cardId: id('磐石软件') })).toThrow('locked');
    const decline = scenario(2, 200);
    give(decline, 0, '沃土化肥');
    const free = play(announce(decline, '沃土化肥'), offer(20), pick(1), { kind: 'endTurn' });
    expect(step(free, { kind: 'liquidate', cardId: id('沃土化肥') }).players[1].exits).toBe(1);
  });

  it('keeps patents and brand markers as they are', () => {
    const state = scenario(2, 300);
    give(state, 0, '同仁医院', { patents: 1 });
    give(state, 0, '长青乳业', { brandMarkers: 2, efficiency: 2 });
    const one = play(announce(state, '同仁医院'), offer(70), pick(1));
    expect(one.players[1].holdings[0].patents).toBe(1);
    const other = announce(state, '长青乳业');
    const [decision] = other.pending;
    if (decision.kind !== 'offer') throw new Error('expected an offer');
    const two = play(other, offer(decision.ask + 1), pick(1));
    expect(two.players[1].holdings[0]).toMatchObject({ brandMarkers: 2, efficiency: 2 });
  });

  it('keeps the limits that hold for a company in one year', () => {
    const state = scenario(2, 200);
    give(state, 0, '星图软件', { stepsThisYear: 1, skillUsedThisYear: true });
    const sold = play(announce(state, '星图软件'), offer(60), pick(1));
    expect(sold.players[1].holdings[0]).toMatchObject({ stepsThisYear: 1, skillUsedThisYear: true });
  });

  it('still works the exit skill and the purchase a full portfolio may make', () => {
    const state = scenario(2, 200);
    for (const name of ['青山铜业', '黑石煤业', '天枢精机', '江南银行', '四方包装'])
      give(state, 0, name);
    dealCompany(state, 0, '微光芯片');
    const sold = play(announce(state, '青山铜业'), offer(70), pick(1));
    expect(sold.players[0].hand).toHaveLength(3);
    expect(sold.turn?.freeAcquire).toBe(true);
    const next = step(sold, { kind: 'acquire', cardId: id('微光芯片') });
    expect(next.players[0].holdings).toHaveLength(5);
    const pricing = forSale();
    withSides(pricing, 0, 'K');
    expect(play(announce(pricing, '磐石软件'), offer(60), pick(1)).turn?.freeAcquire).toBe(true);
  });

  it('pays 交易抽成 to the other players, as any sale does', () => {
    const state = forSale(3);
    give(state, 2, '海角交易所');
    give(state, 2, '北辰游戏');
    const sold = play(announce(state, '磐石软件'), offer(60), offer(null), pick(1));
    expect(sold.players[2].cash).toBe(203);
  });

  it('lets the buyer take a milestone only at the end of their own next turn', () => {
    const state = forSale();
    state.milestoneRow = ['steady'];
    for (const name of ['四方包装', '同仁医院', '泰和保险']) give(state, 1, name);
    const sold = play(announce(state, '磐石软件'), offer(60), pick(1));
    expect(milestoneMet(sold, 1, 'steady')).toBe(true);
    expect(sold.players[1].milestones).toEqual([]);
    const claimed = play(
      sold,
      { kind: 'endTurn' },
      { kind: 'pass', slot: 'research' },
      { kind: 'endTurn', claim: 'steady' }
    );
    expect(claimed.players[1].milestones).toEqual(['steady']);
  });

  it('counts only up to the ask in the year the game ends, and for 重置成本', () => {
    const sold = play(announce(forSale(), '磐石软件'), offer(78), pick(1));
    sold.trigger = 0;
    expect(scoreOf(sold, 1).companies[0]).toMatchObject({ atCost: true, value: 54 });
    const state = scenario(2, 200);
    give(state, 0, '河西水泥');
    const cement = play(announce(state, '河西水泥'), offer(24), pick(1));
    const [holding] = cement.players[1].holdings;
    expect(holding).toMatchObject({ pricePaid: 24, ask: 14 });
    expect(liquidationValue(cement.players[1], holding)).toBe(14);
  });

  it('forgets the lowest hostile offer when the company is sold on', () => {
    const state = scenario(2, 200);
    give(state, 0, '河西水泥', { pricePaid: 30, lowestOffer: 10 });
    const sold = play(announce(state, '河西水泥'), offer(24), pick(1));
    const [holding] = sold.players[1].holdings;
    expect(liquidationValue(sold.players[1], holding)).toBe(14);
  });

  it('forgets the ask when the company is taken over later', () => {
    const state = scenario(2, 200);
    state.multiples.T = 7;
    give(state, 1, '磐石软件', { ask: 40, pricePaid: 60 });
    dealDriver(state, 0, 'raid');
    const won = play(
      state,
      { kind: 'hostile', owner: 1, cardId: id('磐石软件'), offer: 66 },
      { kind: 'takeover', accept: true }
    );
    expect(won.players[0].holdings[0]).not.toHaveProperty('ask');
  });

  it('owes what the offer and the cash cannot repay', () => {
    const state = scenario(2, 200);
    state.players[0].cash = 0;
    give(state, 0, '沃土化肥', { debt: 2 });
    const sold = play(announce(state, '沃土化肥'), offer(20), pick(1));
    expect(sold.players[0]).toMatchObject({ cash: 0, owed: 20 });
  });
});

describe('a round in which every later player has bought', () => {
  it('goes straight to the settlement', () => {
    const state = forSale();
    // Year 2 has no tile to choose, so nothing stops its settlement.
    state.year = 2;
    state.turnNumber = 4;
    state.players[0].usedSlots = ['research', 'operate'];
    state.players[1].usedSlots = ['research', 'operate'];
    const sold = play(announce(state, '磐石软件'), offer(60), pick(1));
    const next = applyAction(sold, 0, { kind: 'endTurn' });
    expect(next.log.some(entry => entry.text.includes('财年结算'))).toBe(true);
    expect(next.year).toBe(3);
  });
});

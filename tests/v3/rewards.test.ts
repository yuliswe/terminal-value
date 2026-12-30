import { MILESTONES } from '#src/v3/data/milestones';
import { P } from '#src/v3/data/params';
import type { Action } from '#src/v3/game';
import { dealMilestones } from '#src/v3/milestones';
import { hasReward, milestoneMet, purchaseParts } from '#src/v3/rules';
import { createGame } from '#src/v3/setup';
import type { GameState } from '#src/v3/state';
import type { MilestoneId } from '#src/v3/types';
import { companyNamed } from '#src/v3/cards';
import { held, offeredActions, seatWith, tableWith } from '#tests/v3/helpers';
import {
  dealCompany,
  dealDriver,
  give,
  id,
  noOffers,
  play,
  scenario,
  showFlagship,
  showInMarket,
  showMilestones,
  step,
  withSides,
} from '#tests/v3/scenario';

const premium = (marketIndex: number, illiquidity?: boolean): Action => ({
  kind: 'buyDirect',
  section: 'companies',
  marketIndex,
  ...(illiquidity ? { illiquidity } : {}),
});
const flagship = (marketIndex: number): Action => ({
  kind: 'buyDirect',
  section: 'flagships',
  marketIndex,
});
const lastTexts = (state: GameState, count: number): string[] =>
  state.log.slice(-count).map(entry => entry.text);

describe('the milestones on the table', () => {
  it('are one for each reward, dealt from its own pile', () => {
    const players = ['甲', '乙'].map(name => ({ id: name, name, isBot: false }));
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const { milestoneRow } = createGame({ players, seed });
      const rewards = milestoneRow.map(
        milestone => MILESTONES.find(spec => spec.id === milestone)?.reward
      );
      expect(rewards).toEqual(['premium', 'rotation', 'combo']);
      milestoneRow.forEach(milestone => seen.add(milestone));
    }
    expect(seen.size).toBe(9);
    expect(dealMilestones(['lean', 'cycle', 'raised', 'chain', 'exits', 'tripod'])).toEqual([
      'chain',
      'cycle',
      'lean',
    ]);
  });

  it('are met at the end of a player’s own turn, all at once, by anybody and for good', () => {
    const start = scenario(2);
    showMilestones(start, 'tripod', 'clean', 'lean');
    for (const seat of [0, 1])
      give(start, seat, ['磐石软件', '江南银行'][seat], { efficiency: 2 });
    give(start, 0, '黑石煤业');
    give(start, 0, '精工轴承');
    const acted = step(start, { kind: 'pass', slot: 'exit' });
    expect(acted.players[0].milestones).toEqual([]);
    const ended = step(acted, { kind: 'endTurn' });
    expect(ended.players[0].milestones).toEqual(['tripod', 'lean']);
    // The other player meets one too, but only at the end of their own turn.
    expect(ended.players[1].milestones).toEqual([]);
    expect(lastTexts(ended, 2)).toEqual([
      '达成里程碑「三足鼎立」，解锁「溢价收购」',
      '达成里程碑「提效」，解锁「组合经营」',
    ]);
    const both = play(ended, { kind: 'pass', slot: 'exit' }, { kind: 'endTurn' });
    expect(both.players[1].milestones).toEqual(['lean']);
    both.players[0].holdings = [];
    const later = play(both, { kind: 'pass', slot: 'research' }, { kind: 'endTurn' });
    expect(later.players[0].milestones).toEqual(['tripod', 'lean']);
    expect(hasReward(later.players[0], 'premium')).toBe(true);
    expect(hasReward(later.players[0], 'rotation')).toBe(false);
    expect(later.milestoneRow).toEqual(['tripod', 'clean', 'lean']);
  });
});

describe('the nine conditions', () => {
  const met = (milestone: MilestoneId, ...holdings: ReturnType<typeof held>[]): boolean =>
    milestoneMet(tableWith([seatWith(holdings)]), 0, milestone);

  it('三足鼎立: companies of three industries', () => {
    expect(met('tripod', held('磐石软件'), held('精工轴承'), held('立方代工'))).toBe(false);
    expect(met('tripod', held('磐石软件'), held('精工轴承'), held('江南银行'))).toBe(true);
  });

  it('造血: enough cash flow together, none of it negative', () => {
    // 江南银行 10 and 巨石搜索 11; efficiency markers bring them to exactly what is asked for.
    const missing = Math.ceil((P.N_FLOW - 21) / 2);
    const enough = held('江南银行', { efficiency: missing });
    const short = held('江南银行', { efficiency: missing - 1 });
    expect(met('cashcow', enough, held('巨石搜索'))).toBe(true);
    expect(met('cashcow', short, held('巨石搜索'))).toBe(false);
    expect(met('cashcow', enough, held('巨石搜索', { efficiency: 3 }), held('山野露营'))).toBe(false);
  });

  it('产业链: two needs supplied by your own companies, orders not counted', () => {
    const supplied = [held('天枢精机'), held('黑石煤业'), held('绿洲存储')];
    expect(met('chain', ...supplied)).toBe(true);
    const ordered = held('绿洲存储', { orders: { equip: { supplier: 1, cardId: 'x' } } });
    expect(met('chain', ordered, held('黑石煤业'), held('西岭电网'))).toBe(false);
  });

  it('退出老手: two exits and two companies', () => {
    const at = (exits: number, count: number): boolean => {
      const holdings = [held('磐石软件'), held('精工轴承')].slice(0, count);
      return milestoneMet(tableWith([seatWith(holdings, { exits })]), 0, 'exits');
    };
    expect([at(2, 2), at(1, 2), at(2, 1)]).toEqual([true, false, false]);
  });

  it('轻装: four companies and no debt or dilution marker on any', () => {
    const four = ['磐石软件', '精工轴承', '江南银行', '黑石煤业'];
    const with4 = (changes = {}): boolean =>
      met('clean', ...four.map((name, at) => held(name, at === 0 ? changes : {})));
    expect(with4()).toBe(true);
    expect([{ debt: 1 }, { diluted: true }, { pillMarkers: 1 }].map(with4)).toEqual([
      false,
      false,
      false,
    ]);
    expect(met('clean', ...four.slice(1).map(name => held(name)))).toBe(false);
  });

  it('全周期: three of the four stages, as they are now', () => {
    const grown = held('蜂巢数据', { growth: 2 });
    expect(met('cycle', held('微光芯片'), held('蜂巢数据'), held('磐石软件'))).toBe(true);
    expect(met('cycle', held('微光芯片'), grown, held('磐石软件'))).toBe(false);
  });

  it('提效: two efficiency markers on your companies together', () => {
    expect(met('lean', held('磐石软件', { efficiency: 1 }))).toBe(false);
    const split = [held('磐石软件', { efficiency: 1 }), held('精工轴承', { efficiency: 1 })];
    expect(met('lean', ...split)).toBe(true);
  });

  it('养成: a company that upgraded in your hands, not one bought grown', () => {
    const start = scenario(2, 200);
    start.multiples.C = 5;
    // One cell from its upgrade, with its needs ordered.
    give(start, 0, '悦龄康养', {
      orders: {
        cover: { supplier: 1, cardId: id('泰和保险') },
        energy: { supplier: 1, cardId: id('黑石煤业') },
      },
    });
    give(start, 1, '泰和保险');
    give(start, 1, '黑石煤业');
    const grown = step(start, { kind: 'accelerate', cardId: id('悦龄康养') });
    expect(milestoneMet(grown, 0, 'raised')).toBe(true);
    const next = play(grown, { kind: 'endTurn' }, { kind: 'pass', slot: 'exit' }, { kind: 'endTurn' });
    const sale = step(next, { kind: 'sell', cardId: id('悦龄康养') });
    const [decision] = sale.pending;
    if (decision.kind !== 'offer') throw new Error('expected an offer');
    const sold = play(
      sale,
      { kind: 'offer', amount: decision.ask + 1 },
      { kind: 'pickOffer', buyer: 1 }
    );
    expect(milestoneMet(sold, 1, 'raised')).toBe(false);
  });

  it('压舱石: three companies of risk 1 or less, before what a flagship takes off', () => {
    const calm = [held('磐石软件'), held('江南银行')];
    expect(met('ballast', ...calm, held('金沙矿业'))).toBe(true);
    // 汇通银行 lowers 安居按揭 from 2 to 1, which does not count.
    const helped = [held('汇通银行'), held('江南银行'), held('安居按揭')];
    expect(met('ballast', ...helped)).toBe(false);
  });
});

describe('溢价收购', () => {
  /** 精工轴承 (price base 6, industry ×7) lies in the market of a player who may buy it there. */
  function unlocked(cash = 200): GameState {
    const state = scenario(2, cash);
    state.players[0].milestones = ['tripod'];
    showInMarket(state, 0, '精工轴承');
    state.players[1].cash = 0;
    return state;
  }

  it('buys a company of the market at once, a cell dearer, and fills its place', () => {
    const state = step(unlocked(), premium(0));
    const [player] = state.players;
    expect(player.cash).toBe(200 - 6 * 9);
    expect(player.holdings[0]).toMatchObject({ cardId: id('精工轴承'), isNew: true, pricePaid: 54 });
    // 尽调 draws two cards on the purchase.
    expect(player.hand).toHaveLength(2);
    expect(state.multiples.I).toBe(9);
    expect(state.market[0] === null || state.market[0] === id('精工轴承')).toBe(false);
    expect(state.turn).toMatchObject({ slot: 'acquire', closed: true });
    expect(state.log.some(entry => entry.text === '溢价收购精工轴承，付 54 现金')).toBe(true);
  });

  it('reads ×13 and two price bases more at the end of the track', () => {
    const state = unlocked();
    state.multiples.I = 13;
    const parts = purchaseParts(state, state.players[0], companyNamed('精工轴承'), false, true);
    expect(parts).toMatchObject({ multiple: 13, premium: 2, list: 6 * 13 + 12 });
  });

  it('keeps every discount, down to half the price with the premium', () => {
    const state = unlocked();
    withSides(state, 0, 'V', 'N', 'CON');
    state.multiples.I = 5;
    dealDriver(state, 0, 'illiq');
    // 42 less 8, 6, 14 and 6 is 8; half of 42 is 21.
    const bought = step(state, premium(0, true));
    expect(bought.players[0].cash).toBe(200 - 21);
    expect(bought.driverDiscard).toHaveLength(1);
  });

  it('adds the cell to what the card’s own skill reads', () => {
    const state = scenario(2);
    state.multiples.R = 11;
    const [seat] = state.players;
    const coal = companyNamed('黑石煤业');
    expect(purchaseParts(state, seat, coal, false, true).list).toBe(
      coal.priceBase * (P.MMIN + 2)
    );
  });

  it('is refused while locked, without room, cash or the blessing of a philosophy', () => {
    const locked = unlocked();
    locked.players[0].milestones = [];
    expect(() => step(locked, premium(0))).toThrow('not unlocked');
    expect(() => step(unlocked(53), premium(0))).toThrow('Not enough cash');
    const full = unlocked();
    for (const name of ['磐石软件', '江南银行', '黑石煤业', '泰和保险', '金沙矿业'])
      give(full, 0, name);
    expect(() => step(full, premium(0))).toThrow('no room');
    const banned = unlocked();
    banned.multiples.I = 5;
    withSides(banned, 0, 'MOM');
    expect(() => step(banned, premium(0))).toThrow('philosophy');
    expect(() => step(unlocked(), premium(0, true))).toThrow('do not hold');
  });
});

describe('资产轮动', () => {
  /** Two companies, a card in hand and 200 cash, after selling one of them. */
  function sold(milestones: MilestoneId[], prepare: (state: GameState) => void = () => undefined): GameState {
    const state = scenario(2, 200);
    state.players[1].cash = 0;
    state.players[0].milestones = milestones;
    give(state, 0, '磐石软件');
    give(state, 0, '江南银行');
    dealCompany(state, 0, '精工轴承');
    prepare(state);
    return noOffers(step(state, { kind: 'sell', cardId: id('磐石软件') }));
  }
  const acquire: Action = { kind: 'acquire', cardId: id('精工轴承') };

  it('buys a company from hand right after an exit for 5 more, without the acquire action', () => {
    const state = sold(['exits']);
    const before = state.players[0].cash;
    const bought = step(state, acquire);
    expect(bought.players[0].cash).toBe(before - 42 - 5);
    expect(bought.players[0].usedSlots).toEqual(['exit']);
    expect(bought.log.some(entry => entry.text === '资产轮动，多付 5 现金')).toBe(true);
    expect(() => step(bought, acquire)).toThrow();
    expect(bought.turn?.freeAcquire).toBe(false);
  });

  it('is needed for that: without it a table that was not full allows no purchase', () => {
    expect(() => step(sold([]), acquire)).toThrow('already taken');
  });

  it('works after a liquidation too, and asks the 5 to be there', () => {
    const state = scenario(2, 45);
    state.players[0].milestones = ['exits'];
    give(state, 0, '白桦林场');
    give(state, 0, '四方包装');
    dealCompany(state, 0, '精工轴承');
    const out = step(state, { kind: 'liquidate', cardId: id('四方包装') });
    out.players[0].cash = 46;
    expect(() => step(out, acquire)).toThrow('Not enough cash');
    out.players[0].cash = 47;
    expect(step(out, acquire).players[0].cash).toBe(0);
  });

  it('costs nothing after a full table, for 市场定价派 and through 壳资源', () => {
    const full = sold(['exits'], state =>
      ['黑石煤业', '泰和保险', '金沙矿业'].forEach(name => give(state, 0, name))
    );
    expect(full.turn).toMatchObject({ freeAcquire: true, freeAcquireFee: 0 });
    const market = sold(['exits'], state => withSides(state, 0, 'K'));
    expect(market.turn).toMatchObject({ freeAcquire: true, freeAcquireFee: 0 });
    const state = scenario(2);
    state.players[0].milestones = ['exits'];
    give(state, 0, '白桦林场');
    const shell = step(state, { kind: 'liquidate', cardId: id('白桦林场') });
    expect(shell.turn).toMatchObject({ freeAcquire: true, freeAcquireFee: 0 });
  });

  it('opens the flagships, and with 溢价收购 the company section too', () => {
    const lay = (state: GameState): void => {
      showFlagship(state, 0, '北方能源');
      showInMarket(state, 0, '立方代工');
    };
    const state = sold(['exits'], lay);
    const cash = state.players[0].cash;
    expect(step(state, flagship(0)).players[0].cash).toBe(cash - P.FLAG_BASE.R * P.BASE.R - 5);
    expect(() => step(state, premium(0))).toThrow('not unlocked');
    const both = sold(['exits', 'tripod'], lay);
    expect(step(both, premium(0)).players[0].holdings).toHaveLength(2);
  });

  it('leaves the old ways to buy at once with cards from hand only', () => {
    const state = sold(['tripod'], start => {
      withSides(start, 0, 'K');
      showFlagship(start, 0, '北方能源');
      showInMarket(start, 0, '立方代工');
    });
    expect(state.turn?.freeAcquire).toBe(true);
    expect(() => step(state, flagship(0))).toThrow('only from your hand');
    expect(() => step(state, premium(0))).toThrow('only from your hand');
    expect(step(state, acquire).players[0].holdings).toHaveLength(2);
  });
});

describe('组合经营', () => {
  function operating(milestones: MilestoneId[], cash = 100): { state: GameState; cards: string[] } {
    const state = scenario(2, cash);
    state.players[0].milestones = milestones;
    give(state, 0, '磐石软件');
    const cards = (['wc', 'wc', 'dd', 'margin'] as const).map(type => dealDriver(state, 0, type));
    return { state, cards };
  }
  const drive = (cardId: string, target?: string): Action =>
    target ? { kind: 'playDriver', cardId, target } : { kind: 'playDriver', cardId };

  it('plays more than two driver cards, each past the second for 4 more', () => {
    const { state, cards } = operating(['lean']);
    const two = play(state, drive(cards[0]), drive(cards[1]));
    expect(two.players[0].cash).toBe(104);
    const three = step(two, drive(cards[2]));
    expect(three.players[0].cash).toBe(100);
    const texts = three.log.map(entry => entry.text);
    expect(texts).toContain('组合经营，第 3 张驱动牌多付 4 现金');
    const four = step(three, drive(cards[3], id('磐石软件')));
    expect(four.players[0].cash).toBe(100 - 8 - 4);
  });

  it('is needed for that, and leaves the first ones at their own cost', () => {
    const { state, cards } = operating([]);
    const two = play(state, drive(cards[0]), drive(cards[1]));
    expect(() => step(two, drive(cards[2]))).toThrow('At most 2 driver cards');
    expect(offeredActions(two).some(action => action.kind === 'playDriver')).toBe(false);
  });

  it('starts one card later for 主动派, whose discount does not touch the 4', () => {
    const { state, cards } = operating(['lean']);
    withSides(state, 0, 'ACT');
    const three = play(state, ...cards.slice(0, 3).map(card => drive(card)));
    expect(three.players[0].cash).toBe(104);
    const four = step(three, drive(cards[3], id('磐石软件')));
    expect(four.players[0].cash).toBe(104 - 6 - 4);
  });

  it('asks for the 4 on top of the card’s own cost', () => {
    const { state, cards } = operating(['lean'], 0);
    const two = play(state, drive(cards[0]), drive(cards[1]));
    two.players[0].cash = 3;
    expect(() => step(two, drive(cards[2]))).toThrow('surcharge');
    two.players[0].cash = 11;
    expect(() => step(two, drive(cards[3], id('磐石软件')))).toThrow('surcharge');
  });
});

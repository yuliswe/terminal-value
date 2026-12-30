import { COMPANIES } from '#src/v3/data/companies';
import { P } from '#src/v3/data/params';
import type { Action } from '#src/v3/game';
import {
  cashFlowOf,
  cashFlowParts,
  debtRoom,
  linkOf,
  ownRiskOf,
  riskOf,
  salePrice,
  skillActive,
  terminalValue,
} from '#src/v3/rules';
import type { Holding, SideId } from '#src/v3/types';
import { held, seatWith, tableWith } from '#tests/v3/helpers';
import {
  dealDriver,
  give,
  id,
  noOffers,
  play,
  scenario,
  settle,
  showFlagship,
  step,
  withSides,
} from '#tests/v3/scenario';

const buy = (marketIndex = 0, illiquidity?: boolean): Action => ({
  kind: 'buyDirect',
  section: 'flagships',
  marketIndex,
  ...(illiquidity ? { illiquidity } : {}),
});

/** Cash flow and risk of the first company, with these others beside it. */
function readings(first: Holding, others: Holding[], ...sides: SideId[]): number[] {
  const seat = seatWith([first, ...others], { sides });
  return [cashFlowOf(seat, first), riskOf(seat, first)];
}

describe('the flagship cards', () => {
  it('are six mature companies, one an industry, that set nothing off and do not grow', () => {
    const flagships = COMPANIES.filter(card => card.flagship);
    expect(flagships.map(card => card.name)).toEqual([
      '天穹云', '济世医药', '万家零售', '东方重装', '汇通银行', '北方能源',
    ]);
    for (const card of flagships)
      expect(card).toMatchObject({
        stage: 'M',
        cashFlow: 14,
        risk: 1,
        liquidation: 12,
        acquire: null,
        steps1: 0,
        priceBase: P.FLAG_BASE[card.industry],
      });
    expect(new Set(flagships.map(card => card.industry)).size).toBe(6);
  });

  it('are never in the deck, a hand or the discards of a game', () => {
    const state = scenario(4);
    const flagships = COMPANIES.filter(card => card.flagship).map(card => card.id);
    for (const cardId of flagships) expect(state.companyDeck).not.toContain(cardId);
    expect([...state.flagshipDeck].sort()).toEqual([...flagships].sort());
  });
});

describe('what a flagship does for the other companies', () => {
  it('adds 3 of cash flow to every other company of its industry with 平台 and 渠道', () => {
    expect(readings(held('磐石软件'), [held('天穹云')])).toEqual([10, 1]);
    expect(readings(held('长青乳业'), [held('万家零售')])).toEqual([12, 0]);
    expect(readings(held('长青乳业'), [held('天穹云')])).toEqual([9, 0]);
    // A startup that loses 3 a year breaks even.
    expect(readings(held('脉搏手环'), [held('天穹云')])[0]).toBe(0);
  });

  it('adds 2 and takes 1 off the risk, down to 0, with 护城河 and 信用', () => {
    expect(readings(held('回春堂药厂'), [held('济世医药')])).toEqual([14, 2]);
    expect(readings(held('旧票据行'), [held('汇通银行')])).toEqual([11, 1]);
    expect(readings(held('金石信托'), [held('汇通银行')])).toEqual([9, 0]);
  });

  it('adds 3 with 链主 to those it supplies and to those that supply it, once each', () => {
    // 天枢精机 needs the energy of 北方能源: 2 for the supply, 3 for the link.
    expect(readings(held('天枢精机'), [held('北方能源')])).toEqual([13, 2]);
    // 青柠电子厂 supplies the parts 东方重装 needs.
    expect(readings(held('青柠电子厂'), [held('东方重装')])[0]).toBe(13);
    // A company of the same industry without a supply link gets nothing.
    expect(readings(held('四方包装'), [held('东方重装')])[0]).toBe(4);
  });

  it('works whether the flagship’s own needs are supplied or not', () => {
    const seat = seatWith([held('东方重装'), held('绿洲存储')]);
    expect(skillActive(seat, seat.holdings[0])).toBe(true);
    // 绿洲存储 needs its equipment.
    expect(cashFlowParts(seat, seat.holdings[1])).toMatchObject({ links: 2, flagship: 3 });
  });

  it('never helps another flagship', () => {
    const seat = seatWith([held('东方重装'), held('北方能源')]);
    expect(seat.holdings.map(holding => linkOf(seat, holding))).toEqual([null, null]);
    // The ore 北方能源 supplies still counts as a supplied need.
    expect(cashFlowOf(seat, seat.holdings[0])).toBe(16);
  });

  it('counts once where two reach: the one that is worth more to the company', () => {
    // 悦龄康养 is a pharma company that needs the energy of 北方能源.
    const both = (changes: Partial<Holding>, ...sides: SideId[]) => {
      const seat = seatWith(
        [held('悦龄康养', changes), held('济世医药'), held('北方能源')],
        { sides }
      );
      return linkOf(seat, seat.holdings[0])?.flagshipId;
    };
    // Cash flow 7 at risk 2: 9 × 9 beats 10 × 8. With 5 it is 8 × 8 against 7 × 9.
    expect(both({})).toBe(id('济世医药'));
    expect(both({ impairment: 1 })).toBe(id('北方能源'));
    // By the market multiple the risk does not count.
    expect(both({}, 'K')).toBe(id('北方能源'));
  });

  it('goes into the terminal value, the sale price and the room for debt', () => {
    const alone = seatWith([held('长青乳业')]);
    const helped = seatWith([held('长青乳业'), held('万家零售')]);
    const table = tableWith([alone]);
    const read = (seat: typeof alone) => [
      terminalValue(table, seat, seat.holdings[0]).value,
      salePrice(table, seat, seat.holdings[0]),
      debtRoom(table, seat, seat.holdings[0]),
    ];
    const [value, price, room] = read(alone);
    expect(read(helped)).toEqual([value + 3 * 10, price + 3 * 7, room + 1]);
  });

  it('leaves the risk markers alone and is gone when the flagship leaves', () => {
    const state = scenario(2, 200);
    state.players[1].cash = 0;
    const pawn = give(state, 0, '旧票据行');
    give(state, 0, '汇通银行');
    const [seat] = state.players;
    expect([pawn.riskMod, ownRiskOf(seat, pawn), riskOf(seat, pawn)]).toEqual([0, 2, 1]);
    const after = noOffers(step(state, { kind: 'sell', cardId: id('汇通银行') }));
    const [left] = after.players[0].holdings;
    expect([cashFlowOf(after.players[0], left), riskOf(after.players[0], left)]).toEqual([9, 2]);
  });
});

describe('buying a flagship', () => {
  it('takes an acquire action and the price on the strip, and fills its place', () => {
    const state = scenario(2, 200);
    state.players[1].cash = 0;
    showFlagship(state, 0, '天穹云');
    const pile = state.flagshipDeck.length;
    const bought = step(state, buy());
    const [player] = bought.players;
    const price = P.FLAG_BASE.T * P.BASE.T;
    expect(player.cash).toBe(200 - price);
    expect(player.holdings[0]).toMatchObject({ cardId: id('天穹云'), isNew: true, pricePaid: price });
    expect(player.usedSlots).toEqual(['acquire']);
    expect(bought.multiples.T).toBe(11);
    expect(bought.flagshipDeck).toHaveLength(pile - 1);
    expect(bought.flagshipMarket[0] === null).toBe(false);
    expect(bought.log.some(entry => entry.text === `收购龙头天穹云，付 ${price} 现金`)).toBe(true);
    expect(() => step(bought, { kind: 'sell', cardId: id('天穹云') })).toThrow();
  });

  it('takes the usual discounts and 流动性折价, and obeys a philosophy', () => {
    const state = scenario(2, 200);
    state.players[1].cash = 0;
    showFlagship(state, 0, '万家零售');
    dealDriver(state, 0, 'illiq');
    withSides(state, 0, 'V');
    // Less 8 for a mature company and a price base for the card.
    const price = P.FLAG_BASE.C * P.BASE.C - P.V_M - P.FLAG_BASE.C;
    expect(step(state, buy(0, true)).players[0].cash).toBe(200 - price);
    withSides(state, 0, 'MOM');
    state.multiples.C = 5;
    expect(() => step(state, buy())).toThrow('philosophy');
  });

  it('leaves the place empty once the pile has run out', () => {
    const state = scenario(2, 200);
    state.players[1].cash = 0;
    const last = showFlagship(state, 1, '天穹云');
    state.removedFlagships.push(...state.flagshipDeck);
    state.flagshipDeck = [];
    const bought = step(state, buy(1));
    expect(bought.players[0].holdings[0].cardId).toBe(last);
    expect(bought.flagshipMarket).toEqual([null, null, null]);
    expect(() => step(state, buy(0))).toThrow('No card');
  });

  it('is locked for the year, and out of the game once sold to the bank or liquidated', () => {
    const state = scenario(2, 200);
    state.players[1].cash = 0;
    give(state, 0, '天穹云', { isNew: true });
    expect(() => step(state, { kind: 'liquidate', cardId: id('天穹云') })).toThrow('locked');
    state.players[0].holdings[0].isNew = false;
    for (const kind of ['sell', 'liquidate'] as const) {
      const out = noOffers(step(state, { kind, cardId: id('天穹云') }));
      expect(out.removedFlagships).toEqual([id('天穹云')]);
      expect(out.companyDiscard).not.toContain(id('天穹云'));
      expect(out.log.at(-1)?.text).toBe('天穹云移出游戏');
    }
  });

  it('is not counted when a player asks to reorganize', () => {
    const state = scenario(2, 150);
    showFlagship(state, 0, '天穹云');
    state.multiples.T = 3;
    // 48 for the flagship, but no other company to be had.
    expect(step(state, { kind: 'reorganize' }).pending[0]).toMatchObject({ kind: 'reorgBuy' });
  });

  it('can be taken over like any mature company', () => {
    const state = scenario(2, 400);
    give(state, 1, '北方能源');
    state.multiples.R = 3;
    dealDriver(state, 0, 'raid');
    const won = play(
      state,
      { kind: 'hostile', owner: 1, cardId: id('北方能源'), offer: P.FLAG_BASE.R * 7 },
      { kind: 'takeover', accept: true }
    );
    expect(won.players[0].holdings[0].cardId).toBe(id('北方能源'));
  });
});

describe('the flagship section at year end', () => {
  it('stays as it is', () => {
    const state = scenario(2, 0);
    const cards = ['天穹云', '万家零售', '北方能源'].map((name, at) => showFlagship(state, at, name));
    expect(settle(state).flagshipMarket).toEqual(cards);
  });
});

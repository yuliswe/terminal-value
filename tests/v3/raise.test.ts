import { P } from '#src/v3/data/params';
import type { Action } from '#src/v3/game';
import { legalOptions } from '#src/v3/options';
import type { GameState } from '#src/v3/state';
import { toView } from '#src/v3/view';
import {
  dealDriver,
  give,
  id,
  play,
  scenario,
  showFlagship,
  showInMarket,
  step,
  withSides,
} from '#tests/v3/scenario';

const flagship: Action = { kind: 'buyDirect', section: 'flagships', marketIndex: 0 };
const premium: Action = { kind: 'buyDirect', section: 'companies', marketIndex: 0 };
const raise = (amount: number | null): Action => ({ kind: 'raise', amount });
const answer = (match: boolean): Action => ({ kind: 'answerRaise', match });
const cash = (state: GameState): number[] => state.players.map(player => player.cash);

/** What 北方能源 costs with its industry on its baseline, and cash enough for it and a raise of 60. */
const PRICE = P.FLAG_BASE.R * P.BASE.R;
const MONEY = PRICE + 60;

/** 北方能源 lies in the market and everybody can pay for it. */
function contested(players = 3, money = MONEY): GameState {
  const state = scenario(players, money);
  showFlagship(state, 0, '北方能源');
  return state;
}

describe('announcing a direct purchase', () => {
  it('asks the others in turn; with nobody raising it has to go through', () => {
    const asked = step(contested(), flagship);
    expect(asked.pending[0]).toMatchObject({
      kind: 'raise',
      playerIndex: 1,
      queue: [2],
      high: null,
      purchase: { buyer: 0, price: PRICE, cardId: id('北方能源') },
    });
    expect(asked.log.at(-1)?.text).toBe(`宣布收购龙头北方能源，价格 ${PRICE}`);
    expect(cash(asked)).toEqual([MONEY, MONEY, MONEY]);
    const bought = play(asked, raise(null), raise(null));
    expect(cash(bought)).toEqual([60, MONEY, MONEY]);
    expect(bought.players[0].holdings).toHaveLength(1);
    expect(bought.log.at(-1)?.text).toBe(`收购龙头北方能源，付 ${PRICE} 现金`);
    expect(bought.multiples.R).toBe(9);
  });

  it('is final, and shows to everybody', () => {
    const options = legalOptions(contested()).filter(({ action }) => action.kind === 'buyDirect');
    expect(options.map(({ action }) => action.final)).toEqual(['others']);
    const asked = step(contested(), flagship);
    expect(toView(asked, 2).pending).toEqual(asked.pending);
  });

  it('goes through at once when nobody could raise', () => {
    const bought = step(contested(3, PRICE + 5), flagship);
    expect(bought.pending).toEqual([]);
    expect(cash(bought)).toEqual([5, PRICE + 5, PRICE + 5]);
  });
});

describe('who may raise', () => {
  const asks = (prepare: (state: GameState) => void): number | null => {
    const state = contested(2);
    prepare(state);
    return step(state, flagship).pending[0]?.playerIndex ?? null;
  };

  it('is anybody with the acquire action, a disc, room and leave to buy', () => {
    expect(asks(() => undefined)).toBe(1);
    expect(asks(state => (state.players[1].usedSlots = ['acquire']))).toBeNull();
    expect(asks(state => (state.players[1].usedSlots = ['research', 'operate', 'exit']))).toBeNull();
    const five = ['磐石软件', '江南银行', '精工轴承', '泰和保险', '金沙矿业'];
    expect(asks(state => five.forEach(name => give(state, 1, name)))).toBeNull();
    expect(
      asks(state => {
        withSides(state, 1, 'MOM');
        state.multiples.R = 5;
      })
    ).toBeNull();
  });

  it('is somebody who can pay their own price and 10 more', () => {
    expect(asks(state => (state.players[1].cash = PRICE + 9))).toBeNull();
    expect(asks(state => (state.players[1].cash = PRICE + 10))).toBe(1);
    // 价值派 pays 8 less.
    expect(
      asks(state => {
        state.players[1].cash = PRICE - 8 + 10;
        withSides(state, 1, 'V');
      })
    ).toBe(1);
  });

  it('passes over somebody who can no longer beat the raise before', () => {
    const state = contested(4);
    state.players[2].cash = PRICE + 14;
    const asked = play(state, flagship, raise(10));
    expect(asked.pending[0]).toMatchObject({ kind: 'raise', playerIndex: 3 });
    state.players[2].cash = PRICE + 15;
    expect(play(state, flagship, raise(10)).pending[0]).toMatchObject({ playerIndex: 2 });
  });
});

describe('raising', () => {
  it('takes 10 or more, then 5 more each time, up to what the raiser can pay', () => {
    const asked = step(contested(), flagship);
    expect(() => step(asked, raise(9))).toThrow('at least 10');
    expect(() => step(asked, raise(12.5))).toThrow('at least 10');
    expect(() => step(asked, raise(61))).toThrow('cannot pay your own price');
    const second = step(asked, raise(20));
    expect(second.log.at(-1)?.text).toBe('加价 20');
    expect(() => step(second, raise(24))).toThrow('at least 5');
    expect(step(second, raise(60)).pending[0]).toMatchObject({
      kind: 'answerRaise',
      playerIndex: 0,
      raiser: 2,
      amount: 60,
    });
  });

  it('is matched by paying the same to the bank', () => {
    const state = play(contested(), flagship, raise(20), raise(null), answer(true));
    expect(cash(state)).toEqual([MONEY - PRICE - 20, MONEY, MONEY]);
    expect(state.players[0].holdings[0]).toMatchObject({ pricePaid: PRICE });
    expect(state.players[1].usedSlots).toEqual([]);
    const texts = state.log.slice(-2).map(entry => entry.text);
    expect(texts).toEqual(['跟价，多付 20 给银行', `收购龙头北方能源，付 ${PRICE} 现金`]);
  });

  it('cannot be matched without the cash', () => {
    const start = contested();
    start.players[0].cash = PRICE + 15;
    const asked = play(start, flagship, raise(20), raise(null));
    expect(() => step(asked, answer(true))).toThrow('cannot match that raise');
    expect(legalOptions(asked)).toHaveLength(1);
  });

  it('hands the card to the raiser when the buyer lets go, who may then do anything', () => {
    const start = contested();
    withSides(start, 1, 'V');
    const state = play(start, flagship, raise(20), raise(null), answer(false));
    expect(cash(state)).toEqual([MONEY + 20, MONEY - (PRICE - 8) - 20, MONEY]);
    expect(state.players[1]).toMatchObject({ usedSlots: ['acquire'], acquiredThisYear: true });
    expect(state.players[1].holdings[0]).toMatchObject({ isNew: true, pricePaid: PRICE - 8 });
    expect(state.multiples.R).toBe(9);
    expect(state.log.some(entry => entry.text === '放手，收下 20 现金，北方能源归玩家2')).toBe(true);
    expect(state.players[0]).toMatchObject({ usedSlots: [], acquiredThisYear: false });
    expect(state.turn).toMatchObject({ playerIndex: 0, slot: null, closed: false });
    // The next flagship is open to them, with the same action.
    showFlagship(state, 1, '万家零售');
    const next = step(state, { ...flagship, marketIndex: 1 } as Action);
    expect(next.pending[0]).toMatchObject({ kind: 'raise', playerIndex: 2 });
  });

  it('costs the raiser a turn of the year', () => {
    const start = contested(2);
    start.players[1].usedSlots = ['research', 'operate'];
    start.turnNumber = 4;
    start.players[0].usedSlots = ['research', 'operate'];
    start.year = 2;
    const state = play(
      start,
      flagship,
      raise(20),
      answer(false),
      { kind: 'pass', slot: 'exit' },
      { kind: 'endTurn' }
    );
    expect(state.year).toBe(3);
  });

  it('works the 收购时 effect of a company for the raiser, who pays the premium too', () => {
    const start = scenario(2, 200);
    start.players[0].milestones = ['tripod'];
    // 金石信托: price base 9, 捡漏.
    showInMarket(start, 0, '金石信托');
    showInMarket(start, 1, '磐石软件');
    const asked = step(start, premium);
    const [decision] = asked.pending;
    if (decision.kind !== 'raise') throw new Error('expected a raise');
    const { price } = decision.purchase;
    expect(asked.log.at(-1)?.text).toBe(`宣布溢价收购金石信托，价格 ${price}`);
    const state = play(asked, raise(10), answer(false));
    expect(cash(state)).toEqual([210, 200 - price - 10]);
    expect(state.pending[0]).toMatchObject({ kind: 'pickMarket', playerIndex: 1 });
    const picked = step(state, { kind: 'pickMarket', marketIndex: 1 });
    expect(picked.players[1].hand).toEqual([id('磐石软件')]);
    expect(picked.turn).toMatchObject({ playerIndex: 0, slot: null });
  });

  it('keeps 流动性折价 in hand when the buyer lets go, and plays it when not', () => {
    const start = contested();
    const card = dealDriver(start, 0, 'illiq');
    const shown = { ...flagship, illiquidity: true } as Action;
    const asked = play(start, shown, raise(10), raise(null));
    expect(asked.pending[0]).toMatchObject({ purchase: { price: PRICE - P.FLAG_BASE.R, illiquidity: true } });
    expect(step(asked, answer(false)).players[0].hand).toEqual([card]);
    const kept = step(asked, answer(true));
    expect(kept.players[0].hand).toEqual([]);
    expect(kept.players[0].cash).toBe(MONEY - (PRICE - P.FLAG_BASE.R) - 10);
  });

  it('after an exit costs the one who lets go only that purchase', () => {
    const start = contested(2, 300);
    start.players[0].milestones = ['exits'];
    give(start, 0, '磐石软件');
    const sold = play(start, { kind: 'sell', cardId: id('磐石软件') }, { kind: 'offer', amount: null });
    const before = sold.players[0].cash;
    const state = play(sold, flagship, raise(10), answer(false));
    expect(state.players[0].cash).toBe(before + 10);
    expect(state.players[0].usedSlots).toEqual(['exit']);
    expect(state.turn).toMatchObject({ slot: 'exit', closed: true, freeAcquire: false });
    expect(() => step(state, flagship)).toThrow();
  });
});

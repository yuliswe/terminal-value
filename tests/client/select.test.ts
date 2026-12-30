import { layerSpan } from '#src/client/screen/layerSpan';
import { closesAt } from '#src/client/screen/useSwipeDown';
import {
  cardless,
  completed,
  selectable,
  stillValid,
  toggled,
} from '#src/client/v3/select/matching';
import { stepped } from '#src/client/v3/decisions/AmountStepper';
import { callingPlayers } from '#src/client/v3/select/calling';
import {
  type Mode,
  modeAllowed,
  playsIn,
  startingMode,
} from '#src/client/v3/select/mode';
import { cardSets } from '#src/client/v3/select/plays';
import { finalWarnings, playText } from '#src/client/v3/select/playText';
import { whyNot } from '#src/client/v3/select/whyNot';
import { undoneMode } from '#src/client/v3/select/undone';
import { pillMarkersFor } from '#src/v3/acquire';
import type { MilestoneId } from '#src/v3/types';
import type { GameState } from '#src/v3/state';
import { type GameView, toView } from '#src/v3/view';
import { playRandomly } from '#tests/v3/playRandomly';
import {
  dealCompany,
  dealDriver,
  give,
  id,
  play,
  scenario,
  showDriver,
  showFlagship,
  showInMarket,
  step,
  withSides,
} from '#tests/v3/scenario';

const plays = [
  { name: 'a', cards: ['a'] },
  { name: 'a again', cards: ['a'] },
  { name: 'a and b', cards: ['a', 'b'] },
  { name: 'c and d', cards: ['c', 'd'] },
  { name: 'nothing', cards: [] },
];

function texts(view: GameView, mode: Mode, chosen: string[]): string[] {
  return completed(playsIn(view, mode), chosen).map(play =>
    playText({ game: view, me: 0 }, play)
  );
}

function openIn(state: GameState, mode: Mode, chosen: string[] = []): Set<string> {
  return selectable(playsIn(toView(state, 0), mode), chosen);
}

describe('choosing a company of your own for 经营', () => {
  it('is possible only with an active skill or a cell to walk', () => {
    const state = scenario(2);
    for (const name of ['同仁医院', '回春堂药厂', '极点云']) give(state, 0, name);
    expect(openIn(state, 'operate')).toEqual(
      new Set([id('回春堂药厂'), id('极点云')])
    );
    expect(texts(toView(state, 0), 'operate', [id('极点云')])).toEqual(['加速极点云']);
  });
});

describe('choosing whose management changes', () => {
  it('opens exactly the companies it may be used on', () => {
    const state = scenario(2);
    for (const name of ['谷雨食品', '金沙矿业', '黑石煤业', '远航重工', '同仁医院'])
      give(state, 0, name);
    expect(openIn(state, 'operate', [id('谷雨食品')])).toEqual(
      new Set([id('黑石煤业'), id('远航重工')])
    );
    state.players[0].cash = 13;
    expect(openIn(state, 'operate').size).toBe(0);
  });

  it('confirms with one card when 谷雨食品 changes its own, and still opens the others', () => {
    const state = scenario(2);
    for (const name of ['谷雨食品', '金沙矿业', '远航重工']) give(state, 0, name);
    state.players[0].holdings[0].riskMod = 1;
    const own = id('谷雨食品');
    expect(texts(toView(state, 0), 'operate', [own])).toHaveLength(1);
    expect(openIn(state, 'operate', [own])).toEqual(new Set([id('远航重工')]));
    expect(texts(toView(state, 0), 'operate', [own, id('远航重工')])).toHaveLength(1);
  });
});

describe('matching chosen cards with moves', () => {
  it('opens every card of any move at first', () => {
    expect([...selectable(plays, [])].sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('then only the cards that go with the chosen ones', () => {
    expect([...selectable(plays, ['a'])]).toEqual(['b']);
    expect([...selectable(plays, ['c'])]).toEqual(['d']);
    expect(selectable(plays, ['a', 'b']).size).toBe(0);
  });

  it('is complete only for exactly the cards of a move, in any order', () => {
    const named = (chosen: string[]) => completed(plays, chosen).map(p => p.name);
    expect(named([])).toEqual([]);
    expect(named(['a'])).toEqual(['a', 'a again']);
    expect(named(['b', 'a'])).toEqual(['a and b']);
    expect(named(['b'])).toEqual([]);
  });

  it('keeps moves without a card apart', () => {
    expect(cardless(plays).map(({ name }) => name)).toEqual(['nothing']);
  });

  it('drops cards that no longer lead anywhere, and lets a card go again', () => {
    expect(stillValid(plays, ['a', 'c'])).toEqual([]);
    expect(stillValid(plays, ['a', 'b'])).toEqual(['a', 'b']);
    expect(toggled(toggled(['a'], 'b'), 'a')).toEqual(['b']);
  });
});

describe('the moves of each mode', () => {
  it('buys a company alone or together with any copy of 流动性折价', () => {
    const state = scenario(2);
    const card = dealCompany(state, 0, '精工轴承');
    const first = dealDriver(state, 0, 'illiq');
    const second = dealDriver(state, 0, 'illiq');
    expect([...openIn(state, 'acquire')].sort()).toEqual([card, first, second].sort());
    const view = toView(state, 0);
    expect(texts(view, 'acquire', [card])).toEqual([
      '收购精工轴承',
    ]);
    expect(texts(view, 'acquire', [second, card])).toEqual([
      '打出「流动性折价」收购精工轴承',
    ]);
    expect([...openIn(state, 'acquire', [card, first])]).toEqual([]);
  });

  it('offers one move for each thing a company can do', () => {
    const state = scenario(2);
    const axle = give(state, 0, '精工轴承', { debt: 0 });
    const names = texts(toView(state, 0), 'exit', [axle.cardId]);
    expect(names).toEqual(['出售精工轴承', '清算精工轴承']);
    expect(texts(toView(state, 0), 'finance', [axle.cardId])).toEqual([
      '发债 精工轴承',
      '增发 精工轴承',
    ]);
  });

  it('reaches over to another table for a hostile offer', () => {
    const state = scenario(2, 150);
    const target = give(state, 1, '磐石软件');
    state.multiples.T = 7;
    const raid = dealDriver(state, 0, 'raid');
    const view = toView(state, 0);
    const open = openIn(state, 'acquire', [raid]);
    expect([...open]).toEqual([target.cardId]);
    expect(callingPlayers(view, 0, open)).toEqual([1]);
    expect(callingPlayers(view, 1, open)).toEqual([]);
    const offers = texts(view, 'acquire', [target.cardId, raid]);
    expect(offers).toEqual([66, 78, 90].map(offer => `报价 ${offer} 收购磐石软件`));
    const forced = (offer: number) => {
      const [, owner] = view.players;
      return pillMarkersFor(view, owner, owner.holdings[0], offer);
    };
    // Each button is the least that forces one marker more.
    expect([66, 77, 78, 89, 90].map(forced)).toEqual([1, 1, 2, 2, 3]);
    state.players[0].cash = 80;
    expect(texts(toView(state, 0), 'acquire', [target.cardId, raid])).toHaveLength(2);
  });

  it('researches a driver card of the market, and says why a flagship cannot be', () => {
    const state = scenario(2);
    const driver = showDriver(state, 1, 'moat');
    const flagship = showFlagship(state, 0, '万家零售');
    const view = toView(state, 0);
    expect([...openIn(state, 'research')]).toEqual([driver]);
    expect(texts(view, 'research', [driver])).toEqual(['调研：拿走「护城河」']);
    expect(whyNot(view, 'research', [], flagship)).toBe(
      '万家零售现在不能选。龙头不能用调研拿，只能在收购时当场买。'
    );
  });

  it('buys a flagship, and a company of the market once that is unlocked', () => {
    const state = scenario(2, 300);
    const flagship = showFlagship(state, 0, '万家零售');
    const company = showInMarket(state, 0, '精工轴承');
    const card = dealDriver(state, 0, 'illiq');
    expect([...openIn(state, 'acquire')].sort()).toEqual([card, flagship].sort());
    state.players[0].milestones = ['tripod'];
    expect([...openIn(state, 'acquire')].sort()).toEqual([card, company, flagship].sort());
    const view = toView(state, 0);
    expect(texts(view, 'acquire', [flagship])).toEqual(['收购龙头万家零售']);
    expect(texts(view, 'acquire', [card, flagship])).toEqual(['用「流动性折价」收购龙头万家零售']);
    expect(texts(view, 'acquire', [company])).toEqual(['溢价收购精工轴承']);
    expect(texts(view, 'acquire', [company, card])).toEqual(['用「流动性折价」溢价收购精工轴承']);
  });

  it('spends the purchase after an exit on what the rewards of the player allow', () => {
    const after = (milestones: MilestoneId[]) => {
      const state = scenario(2, 300);
      state.players[1].cash = 0;
      state.players[0].milestones = milestones;
      withSides(state, 0, 'K');
      const sold = give(state, 0, '磐石软件');
      const cards = [
        dealCompany(state, 0, '江南银行'),
        showFlagship(state, 0, '万家零售'),
        showInMarket(state, 0, '精工轴承'),
      ];
      const open = openIn(step(state, { kind: 'sell', cardId: sold.cardId }), 'exit');
      return cards.map(cardId => open.has(cardId));
    };
    expect(after([])).toEqual([true, false, false]);
    expect(after(['tripod'])).toEqual([true, false, false]);
    expect(after(['exits'])).toEqual([true, true, false]);
    expect(after(['exits', 'tripod'])).toEqual([true, true, true]);
  });

  it('has a button for each side a marker can be bought back on', () => {
    const state = scenario(2, 300);
    const both = give(state, 0, '精工轴承', { diluted: true, pillMarkers: 1 });
    const pill = give(state, 0, '磐石软件', { pillMarkers: 1 });
    const view = toView(state, 0);
    const buybacks = (cardId: string) =>
      texts(view, 'finance', [cardId]).filter(text => text.startsWith('回购'));
    expect(buybacks(both.cardId)).toEqual(['回购 精工轴承 的稀释标记', '回购 精工轴承 的毒丸标记']);
    expect(buybacks(pill.cardId)).toEqual(['回购 磐石软件']);
  });

  it('plays a third driver card once that is unlocked, and says what it costs more', () => {
    const state = scenario(2, 100);
    state.players[0].milestones = ['lean'];
    const target = give(state, 0, '磐石软件').cardId;
    const cards = [0, 1, 2].map(() => dealDriver(state, 0, 'margin'));
    const text = (now: GameState, card: string) =>
      texts(toView(now, 0), 'operate', [card, target]);
    expect(text(state, cards[0])).toEqual(['打出「提升利润率」用在磐石软件']);
    const two = play(
      state,
      ...cards.slice(0, 2).map(cardId => ({ kind: 'playDriver' as const, cardId, target }))
    );
    expect(text(two, cards[2])).toEqual(['打出「提升利润率」用在磐石软件（多付 4）']);
    two.players[0].milestones = [];
    expect(text(two, cards[2])).toEqual([]);
  });

  it('has a button without a card for drawing and passing', () => {
    const state = scenario(2);
    const card = showInMarket(state, 0, '黑石煤业');
    const all = playsIn(toView(state, 0), 'research');
    expect(cardless(all).map(({ action }) => action.kind).sort()).toEqual([
      'pass',
      'researchDeck',
    ]);
    expect([...selectable(all, [])]).toEqual([card]);
  });

  it('names one card once when a skill is used on its own company', () => {
    const view = toView(scenario(2), 0);
    const action = { kind: 'useSkill', cardId: 'c01', target: 'c01' } as const;
    expect(cardSets(view, action)).toEqual([['c01']]);
  });
});

describe('decisions about cards on the table', () => {
  it('start the mode by themselves and allow no other', () => {
    const start = scenario(2);
    showInMarket(start, 0, '黑石煤业');
    const card = dealCompany(start, 0, '枯水电站');
    const view = toView(step(start, { kind: 'acquire', cardId: card }), 0);
    expect(view.pending[0]).toMatchObject({ kind: 'pickMarket' });
    expect(startingMode(view)).toBe('pickMarket');
    expect(modeAllowed(view, 'acquire')).toBe(false);
    expect(cardless(playsIn(view, 'pickMarket'))).toHaveLength(1);
  });

  it('do not start for anybody else', () => {
    expect(startingMode(toView(scenario(2), 1))).toBeNull();
  });
});

describe('choosing again after a move is taken back', () => {
  it('opens the action or the outsourcing list the move was made in', () => {
    const state = scenario(2);
    const axle = give(state, 0, '精工轴承');
    const mill = give(state, 0, '天枢精机');
    const coal = give(state, 1, '黑石煤业');
    const now = toView(state, 0);
    const after = (action: Parameters<typeof step>[1]) => toView(step(state, action), 0);
    expect(undoneMode(after({ kind: 'sell', cardId: axle.cardId }), now)).toBe('exit');
    expect(undoneMode(after({ kind: 'issueDebt', cardId: axle.cardId }), now)).toBe('finance');
    const order = after({
      kind: 'order',
      cardId: mill.cardId,
      need: 'energy',
      supplier: 1,
      supplierCardId: coal.cardId,
    });
    expect(undoneMode(order, now)).toBe('orders');
    expect(undoneMode(now, now)).toBeNull();
    expect(undoneMode(now, order)).toBeNull();
  });
});

describe('what the buttons say', () => {
  it('warns only about moves that are final', () => {
    const state = scenario(2);
    const axle = give(state, 0, '精工轴承');
    // Nobody can offer more than the bank, so the sale can be taken back.
    state.players[1].cash = 10;
    showInMarket(state, 0, '黑石煤业');
    const view = toView(state, 0);
    const warned = (mode: Mode, cardId: string) =>
      finalWarnings({ game: view, me: 0 }, completed(playsIn(view, mode), [cardId])).join('');
    expect(warned('exit', axle.cardId)).toBe('');
    // Nothing chosen yet: nothing to warn about.
    expect(finalWarnings({ game: view, me: 0 }, [])).toEqual([]);
    expect(warned('research', view.market[0]!)).toContain('不能撤销');
  });

  it('name every move of whole random games, without its price, and tell moves apart', () => {
    const plain = new Set(['pass', 'researchDeck', 'pickMarket', 'lender']);
    const formed = new Set([
      'endTurn', 'discardRaid', 'bid', 'answerBid', 'takeover', 'reinvest',
      'finishReinvest', 'tile', 'openReport', 'follow', 'offer', 'pickOffer',
      'reorganize', 'reorgBuy',
      'raise', 'answerRaise',
    ]);
    playRandomly(3, 12, state => {
      const [decision] = state.pending;
      const seat = decision?.playerIndex ?? state.turn?.playerIndex;
      if (seat === undefined) return;
      const view = toView(state, seat);
      const said = new Map<string, string>();
      for (const action of view.options) {
        if (formed.has(action.kind)) continue;
        const text = playText({ game: view, me: seat }, { action });
        if (!text || /undefined|null|得 |(?<!多)付 |分数|倍数/.test(text))
          throw new Error(`${action.kind}: ${text}`);
        if (/\d/.test(text) && !['researchDeck', 'useSkill', 'hostile'].includes(action.kind) && !text.endsWith('（多付 4）'))
          throw new Error(`a number in ${text}`);
        for (const set of cardSets(view, action))
          if (set.length === 0 && !plain.has(action.kind))
            throw new Error(`no card for ${action.kind}`);
        // Two copies of a driver card, in hand or in the market, make two moves that are really one.
        const named =
          action.kind === 'researchMarket' && action.section === 'drivers'
            ? view.driverMarket[action.marketIndex]
            : JSON.stringify(action);
        const move = (named ?? '').replace(/(d-\w+)-\d/g, '$1');
        if ((said.get(text) ?? move) !== move) throw new Error(`two moves say ${text}`);
        said.set(text, move);
      }
    });
  });
});

describe('where a window lies over a zoomed page', () => {
  const PAGE = 1073;

  it('covers what the player sees while the window fits in there', () => {
    const seen = { left: 200, width: 390 };
    expect(layerSpan(seen, 0, PAGE, null)).toEqual(seen);
    expect(layerSpan(seen, 304, PAGE, 0)).toEqual(seen);
  });

  it('centres a wider window on it, but never off the page', () => {
    const at = (left: number) => layerSpan({ left, width: 104 }, 304, PAGE, null);
    expect(at(400)).toEqual({ left: 300, width: 304 });
    expect(at(0)).toEqual({ left: 0, width: 304 });
    expect(at(969)).toEqual({ left: 769, width: 304 });
  });

  it('leaves it in place while the player pans across it, and takes it along beyond', () => {
    const pan = (left: number) =>
      layerSpan({ left, width: 100 }, 304, PAGE, 300).left;
    expect(pan(300)).toBe(300);
    expect(pan(504)).toBe(300);
    expect(pan(520)).toBe(316);
    expect(pan(280)).toBe(280);
  });
});

describe('letting go of the sheet', () => {
  it('closes it after a long pull or a flick, and not otherwise', () => {
    expect(closesAt(300, 0, 760)).toBe(true);
    expect(closesAt(60, 0.9, 760)).toBe(true);
    expect(closesAt(60, 0.1, 760)).toBe(false);
    expect(closesAt(0, 0.9, 760)).toBe(false);
  });
});

describe('setting a bid with buttons', () => {
  it('goes up and down by 5 and never steps out of the range', () => {
    expect(stepped(10, 1, 10, 50)).toBe(15);
    expect(stepped(15, -1, 10, 50)).toBe(10);
    // The last press up stops at all the cash in hand, even off the fives.
    expect(stepped(180, 1, 10, 183)).toBe(183);
    expect(stepped(183, 1, 10, 183)).toBe(183);
    // From there one press down goes back to the last multiple of 5, not 5 lower.
    expect(stepped(183, -1, 10, 183)).toBe(180);
    expect(stepped(180, -1, 10, 183)).toBe(175);
    // A least that is off the fives is an end too: up to the next five, down to it again.
    expect(stepped(64, 1, 64, 74)).toBe(65);
    expect(stepped(70, 1, 64, 74)).toBe(74);
    expect(stepped(74, -1, 64, 74)).toBe(70);
    expect(stepped(65, -1, 64, 74)).toBe(64);
    expect(stepped(10, -1, 10, 10)).toBe(10);
    expect(stepped(10, 1, 10, 10)).toBe(10);
  });
});

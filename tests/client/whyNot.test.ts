import { type Mode, playsIn } from '#src/client/v3/select/mode';
import { selectable } from '#src/client/v3/select/matching';
import { whyNot } from '#src/client/v3/select/whyNot';
import { cardOf } from '#src/v3/cards';
import { toView } from '#src/v3/view';
import { playRandomly } from '#tests/v3/playRandomly';
import {
  dealCompany,
  dealDriver,
  give,
  scenario,
  showInMarket,
  withSides,
} from '#tests/v3/scenario';

describe('a card that cannot be chosen', () => {
  it('names the philosophy that bans the purchase, with the numbers', () => {
    const state = scenario(2, 150);
    withSides(state, 0, 'CON');
    state.multiples.T = 13;
    state.bases.T = 7;
    state.multiples.H = 13;
    state.bases.H = 11;
    const banned = dealCompany(state, 0, '北辰游戏');
    const allowed = dealCompany(state, 0, '百草堂');
    const view = toView(state, 0);
    const open = selectable(playsIn(view, 'acquire'), []);
    expect([open.has(banned), open.has(allowed)]).toEqual([false, true]);
    expect(whyNot(view, 'acquire', [], banned)).toBe(
      '北辰游戏现在不能选。你翻定了「逆向派」：科技倍数比基准高 3 格，高 2 格或更多就不能收购。'
    );
  });

  it('says what is missing: cash, or a year of holding', () => {
    const state = scenario(2, 10);
    const dear = dealCompany(state, 0, '磐石软件');
    const locked = give(state, 0, '精工轴承', { isNew: true }).cardId;
    const view = toView(state, 0);
    expect(whyNot(view, 'acquire', [], dear)).toBe('磐石软件现在不能选。现金不够。');
    expect(whyNot(view, 'exit', [], locked)).toBe(
      '精工轴承现在不能选。今年新买的公司还在锁定期。'
    );
  });

  it('says so when the action has no use for the card at all', () => {
    const state = scenario(2);
    const driver = dealDriver(state, 0, 'margin');
    showInMarket(state, 0, '黑石煤业');
    const view = toView(state, 0);
    expect(whyNot(view, 'acquire', [], driver)).toBe('「收购」里用不到「提升利润率」。');
    expect(whyNot(view, 'acquire', [], view.market[0]!)).toBe(
      '黑石煤业现在不能选。还没有解锁「溢价收购」，不能直接买公开市场上的公司。'
    );
    expect(whyNot(view, 'finance', [], view.market[0]!)).toBe('「融资」里用不到黑石煤业。');
  });

  it('has something to say about every greyed card of whole random games', () => {
    const modes: Mode[] = ['research', 'acquire', 'operate', 'finance', 'exit'];
    let asked = 0;
    playRandomly(3, 31, state => {
      if (!state.turn || state.pending.length > 0) return;
      const seat = state.turn.playerIndex;
      const view = toView(state, seat);
      const cards = [
        ...view.players[seat].hand,
        ...view.players.flatMap(player => player.holdings.map(held => held.cardId)),
        ...view.market.filter((cardId): cardId is string => cardId !== null),
      ];
      for (const mode of modes) {
        const open = selectable(playsIn(view, mode), []);
        for (const cardId of cards.filter(card => !open.has(card))) {
          const said = whyNot(view, mode, [], cardId);
          asked += 1;
          if (said.includes('这一步现在不能做') || !said.endsWith('。'))
            throw new Error(`${mode} ${cardOf(cardId).id}: ${said}`);
        }
      }
    });
    expect(asked > 1000).toBe(true);
  });
});

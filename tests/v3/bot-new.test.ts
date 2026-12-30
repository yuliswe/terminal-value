import { chooseAction } from '#src/v3/bot/choose';
import { offerFor } from '#src/v3/bot/offers';
import { followAmount, reportToOpen } from '#src/v3/bot/reports';
import { reportCardId } from '#src/v3/cards';
import type { Action } from '#src/v3/game';
import type { GameState } from '#src/v3/state';
import { dealCompany, dealDriver, give, id, scenario, step } from '#tests/v3/scenario';

/** Player 1 has claimed a tech short with 12 on it and player 2 is asked. */
function asked(players: number, cash = 100): GameState {
  const state = scenario(players, cash);
  const action: Action = {
    kind: 'openReport',
    cardId: dealDriver(state, 0, 'margin'),
    industry: 'T',
    direction: 'short',
    stake: 12,
  };
  return step(state, action);
}

function followed(state: GameState): number | null {
  const [decision] = state.pending;
  if (decision.kind !== 'follow') throw new Error('expected a follow decision');
  return followAmount(state, decision);
}

describe('computer players and research reports', () => {
  it('follow with the most they can when it promises something', () => {
    expect(followed(asked(4))).toBe(12);
    expect(followed(asked(2))).toBe(12);
    const thin = asked(4);
    thin.players[1].cash = 19;
    expect(followed(thin)).toBe(8);
  });

  it('stay out when they hold that very report or it has been revealed', () => {
    const held = asked(4);
    held.players[1].hand.push(reportCardId('T', 'short'));
    expect(followed(held)).toBeNull();
    const known = asked(4);
    known.settledReports = [reportCardId('T', 'short')];
    expect(followed(known)).toBeNull();
    known.settledReports = ['d-long-R', 'd-long-F', 'd-short-F'];
    expect(followed(known)).toBeNull();
  });

  it('never look at the card or at another hand', () => {
    for (const card of ['d-short-T', 'd-long-R', 'c07']) {
      const state = asked(3);
      state.reports[0].cardId = card;
      state.players[0].hand = ['d-short-T'];
      state.players[2].hand = ['d-short-T', 'c08'];
      expect(chooseAction(state)).toEqual(chooseAction(asked(3)));
    }
    const open = (hand: string[]) => {
      const state = scenario(3);
      dealDriver(state, 0, 'margin');
      state.players[1].hand = hand;
      return reportToOpen(state, 0);
    };
    expect(open(['d-short-T', 'd-long-T'])).toEqual(open([]));
  });

  it('open a real report with 12, for more than a bluff promises', () => {
    const state = scenario(4);
    give(state, 0, '同仁医院');
    dealDriver(state, 0, 'margin');
    const bluff = reportToOpen(state, 0);
    state.players[0].hand.push('d-long-F');
    const real = reportToOpen(state, 0)!;
    expect(real.action).toMatchObject({
      cardId: 'd-long-F',
      industry: 'F',
      direction: 'long',
      stake: 12,
    });
    expect(real.value).toBeGreaterThan(bluff?.value ?? 0);
    expect(chooseAction(state)).toEqual(real.action);
  });

  it('press the price of what they are about to buy, keeping that card in hand', () => {
    const state = scenario(4, 120);
    const wanted = dealCompany(state, 0, '北原石油');
    dealDriver(state, 0, 'margin');
    const opening = reportToOpen(state, 0)!;
    expect(opening).toMatchObject({ helps: true });
    expect(opening.action).toMatchObject({ industry: 'R', direction: 'short' });
    expect(opening.action.cardId === wanted).toBe(false);
  });

  it('do the same thing every time in the same state', () => {
    const state = scenario(4);
    dealDriver(state, 0, 'margin');
    expect(chooseAction(state)).toEqual(chooseAction(structuredClone(state)));
  });
});

describe('computer players and sale inquiries', () => {
  function forSale(cash: number, year = 2): GameState {
    const state = scenario(2, cash);
    state.year = year;
    give(state, 0, '磐石软件');
    return step(state, { kind: 'sell', cardId: id('磐石软件') });
  }
  const offered = (state: GameState): number | null => {
    const [decision] = state.pending;
    return decision.kind === 'offer' ? offerFor(state, decision) : null;
  };

  it('offer up to the highest allowed for a company worth far more to them', () => {
    // 7 a year for nine years and 63 at the end, against an ask of 54.
    expect(offered(forSale(300))).toBe(78);
    expect(offered(forSale(70))).toBe(70);
  });

  it('stay out when the company would bring them next to nothing', () => {
    const late = forSale(300, 10);
    late.players[0].holdings[0].impairment = 3;
    expect(offered(late)).toBeNull();
    expect(chooseAction(late)).toEqual({ kind: 'offer', amount: null });
  });

  it('take the highest offer as sellers', () => {
    const state = forSale(300);
    const sold = step(state, { kind: 'offer', amount: 60 });
    expect(chooseAction(sold)).toEqual({ kind: 'pickOffer', buyer: 1 });
  });
});

describe('computer players without a company', () => {
  it('reorganize when they have nothing to buy, and buy when they have', () => {
    const state = scenario(2, 60);
    expect(chooseAction(state)).toEqual({ kind: 'reorganize' });
    const asked = step(state, { kind: 'reorganize' });
    expect(chooseAction(asked)).toMatchObject({ kind: 'reorgBuy' });
    dealCompany(state, 0, '微光芯片');
    expect(chooseAction(state).kind === 'reorganize').toBe(false);
  });
});

import { finalBecause } from '#src/client/v3/options';
import { needStates, orderWith, supplyLinks } from '#src/client/v3/table';
import { COMPANIES } from '#src/v3/data/companies';
import { legalOptions } from '#src/v3/options';
import { supplyOf } from '#src/v3/rules';
import { toView } from '#src/v3/view';
import { playRandomly } from '#tests/v3/playRandomly';
import { dealDriver, give, id, scenario } from '#tests/v3/scenario';

describe('where the needs of a company come from', () => {
  it('names the own supplier, the outsourced one and what is missing', () => {
    const state = scenario(2);
    const customer = give(state, 0, '天枢精机');
    const view = () => toView(state, 0);
    const sources = () =>
      needStates(view(), view().players[0], customer).map(need => need.source);
    expect(sources()).toEqual(['missing']);
    customer.orders.energy = { supplier: 1, cardId: id('黑石煤业') };
    give(state, 1, '黑石煤业');
    expect(sources()).toEqual(['order']);
    expect(orderWith(view(), id('黑石煤业'))).toMatchObject({
      playerIndex: 0,
      customer: '天枢精机',
      need: 'energy',
    });
  });

  it('counts a need 转型 covers as supplied by yourself', () => {
    const state = scenario(2);
    const pivot = give(state, 0, '飞梭无人机');
    give(state, 0, '老街影楼');
    const view = toView(state, 0);
    expect(needStates(view, view.players[0], pivot)).toMatchObject([
      { source: 'own' },
    ]);
  });

  it('agrees with the rules for every company next to every other', () => {
    for (const card of COMPANIES.filter(({ needs }) => needs.length > 0))
      for (const other of COMPANIES) {
        if (other.id === card.id) continue;
        const state = scenario(2);
        const holding = give(state, 0, card.name);
        give(state, 0, other.name);
        const view = toView(state, null);
        const [seat] = view.players;
        const own = needStates(view, seat, holding).filter(
          need => need.source === 'own'
        );
        if (own.length !== supplyOf(seat, holding).own)
          throw new Error(`${card.name} next to ${other.name}`);
      }
  });

  it('points out market cards that fit the supply chain either way', () => {
    const state = scenario(2);
    give(state, 0, '天枢精机');
    expect(supplyLinks(state.players[0], id('黑石煤业'))[0]).toContain('能源');
    give(state, 0, '黑石煤业');
    expect(supplyLinks(state.players[0], id('沃土化肥'))).toEqual([]);
  });
});

describe('moves that are asked about twice', () => {
  it('are the ones 撤销 cannot take back', () => {
    const state = scenario(2);
    const dd = dealDriver(state, 0, 'dd');
    const wc = dealDriver(state, 0, 'wc');
    const view = toView(state, 0);
    expect(finalBecause(view, { kind: 'researchDeck' })).not.toBeNull();
    expect(finalBecause(view, { kind: 'discardRaid' })).not.toBeNull();
    expect(finalBecause(view, { kind: 'playDriver', cardId: dd })).not.toBeNull();
    expect(finalBecause(view, { kind: 'playDriver', cardId: wc })).toBeNull();
    expect(finalBecause(view, { kind: 'pass', slot: 'exit' })).toBeNull();
  });

  it('leave out nothing the engine makes final, in whole random games', () => {
    const missed = new Set<string>();
    playRandomly(3, 77, state => {
      if (!state.turn || state.pending.length > 0) return;
      const view = toView(state, state.turn.playerIndex);
      for (const { action, next } of legalOptions(state))
        if (action.kind !== 'endTurn' && !next.canUndo)
          if (finalBecause(view, action) === null) missed.add(action.kind);
    });
    expect([...missed]).toEqual([]);
  });
});

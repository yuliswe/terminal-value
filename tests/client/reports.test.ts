import { completed, selectable } from '#src/client/v3/select/matching';
import { modeAllowed, playsIn } from '#src/client/v3/select/mode';
import { CLAIM_ROWS, openChips, withChip } from '#src/client/v3/select/opening';
import { finalWarning, playText } from '#src/client/v3/select/playText';
import { reportAbout, revealedText } from '#src/client/v3/reports';
import type { GameState } from '#src/v3/state';
import { toView } from '#src/v3/view';
import {
  dealCompany,
  dealDriver,
  give,
  id,
  play,
  scenario,
  step,
} from '#tests/v3/scenario';

const [WAYS, TRADES, STAKES] = CLAIM_ROWS;

/** The answers that can be chosen in a row, by what stands on them. */
function labels(state: GameState, chosen: string[], row = WAYS): string[] {
  const open = openChips(playsIn(toView(state, 0), 'opening'), chosen, row);
  return row.chips.filter(chip => open.has(chip.id)).map(chip => chip.label);
}

function withHand(cash = 100): { state: GameState; card: string } {
  const state = scenario(2, cash);
  return { state, card: dealDriver(state, 0, 'margin') };
}

describe('opening a report', () => {
  it('starts with every hand card and every answer that is legal', () => {
    const { state, card } = withHand();
    const company = dealCompany(state, 0, '黑石煤业');
    const plays = playsIn(toView(state, 0), 'opening');
    const cards = [...selectable(plays, [])].filter(open => !open.includes('-') || open === card);
    expect(cards.sort()).toEqual([company, card].sort());
    expect(labels(state, [])).toEqual(['做空', '做多']);
    expect(labels(state, [], TRADES)).toHaveLength(6);
    expect(labels(state, [], STAKES)).toEqual(['4', '8', '12']);
  });

  it('closes the industries whose multiple is at the end of that way', () => {
    const { state } = withHand();
    state.multiples.T = 3;
    state.multiples.H = 13;
    expect(labels(state, ['direction-short'], TRADES)).not.toContain('科技');
    expect(labels(state, ['direction-short'], TRADES)).toContain('医药');
    expect(labels(state, ['direction-long'], TRADES)).not.toContain('医药');
    // The same the other way round, when the industry is chosen first.
    expect(labels(state, ['industry-T'])).toEqual(['做多']);
  });

  it('closes a stake the cash does not reach and a way somebody has opened', () => {
    const { state } = withHand(9);
    expect(labels(state, [], STAKES)).toEqual(['4', '8']);
    state.reports.push({
      opener: 1,
      cardId: 'd-margin-2',
      industry: 'C',
      direction: 'short',
      stakes: [{ playerIndex: 1, amount: 4 }],
      cells: 0,
      moved: 0,
    });
    expect(labels(state, [])).toEqual(['做多']);
  });

  it('holds one answer in a row, and lets it go on a second tap', () => {
    const short = withChip(['card'], WAYS, 'direction-short');
    expect(short).toEqual(['card', 'direction-short']);
    expect(withChip(short, WAYS, 'direction-long')).toEqual(['card', 'direction-long']);
    expect(withChip(short, WAYS, 'direction-short')).toEqual(['card']);
    expect(withChip(short, STAKES, 'stake-4')).toEqual([...short, 'stake-4']);
  });

  it('keeps the rest of a row open while one of it is chosen', () => {
    const { state, card } = withHand();
    expect(labels(state, [card, 'direction-short'])).toEqual(['做空', '做多']);
  });

  it('is complete with a card and all three answers, and names the move', () => {
    const { state, card } = withHand();
    const view = toView(state, 0);
    const plays = playsIn(view, 'opening');
    const claim = ['direction-short', 'industry-T', 'stake-12'];
    expect(completed(plays, claim)).toEqual([]);
    const ready = completed(plays, [...claim, card]);
    expect(ready.map(made => playText({ game: view, me: 0 }, made))).toEqual([
      '起手：做空科技，押 12',
    ]);
    expect(finalWarning(view, ready)).toBe('确认之后不能撤销');
  });

  it('is not there without a card, without cash or in a last action', () => {
    const empty = scenario(2);
    expect(modeAllowed(toView(empty, 0), 'opening')).toBe(false);
    expect(modeAllowed(toView(withHand(3).state, 0), 'opening')).toBe(false);
    const { state } = withHand();
    expect(modeAllowed(toView(state, 0), 'opening')).toBe(true);
    state.trigger = 1;
    expect(modeAllowed(toView(state, 0), 'opening')).toBe(false);
  });
});

describe('what the table says about a report', () => {
  const opened = (): GameState => {
    const { state, card } = withHand();
    return play(
      state,
      { kind: 'openReport', cardId: card, industry: 'T', direction: 'short', stake: 8 },
      { kind: 'follow', amount: 4 }
    );
  };

  it('tells its opener which card it is, and nobody else', () => {
    const state = opened();
    const linesFor = (viewer: number | null) => {
      const view = toView(state, viewer);
      return reportAbout(view, view.reports[0]).state;
    };
    const open = [
      '玩家1（起手）押 8',
      '玩家2 跟 4',
      '牌上一共 12',
      '已经让科技倍数降了 1 格',
    ];
    expect(linesFor(0)).toEqual([...open, '你扣的是：提升利润率']);
    expect(linesFor(1)).toEqual(open);
    expect(linesFor(null)).toEqual(open);
  });

  it('lists the real reports that were revealed', () => {
    const state = scenario(2);
    expect(revealedText(toView(state, 0))).toBe('');
    state.settledReports = ['d-short-T', 'd-long-C'];
    expect(revealedText(toView(state, 0))).toBe('已翻出的真报告：科技做空、消费买入');
  });
});

describe('selling a company others may offer for', () => {
  it('says beside the confirm button that they are asked first', () => {
    const state = scenario(2, 200);
    give(state, 0, '磐石软件');
    const warning = () => {
      const view = toView(state, 0);
      return finalWarning(view, completed(playsIn(view, 'exit'), [id('磐石软件')]));
    };
    expect(warning()).toBe('出售磐石软件：先向其他玩家询价，宣布后不能收回。');
    state.players[1].cash = 10;
    expect(warning()).toBe('');
  });
});

describe('the companies of a reorganization', () => {
  it('are bought with one confirm button each, and for good', () => {
    const view = toView(step(scenario(2, 40), { kind: 'reorganize' }), 0);
    const [decision] = view.pending;
    if (decision?.kind !== 'reorgBuy') throw new Error('expected a purchase');
    const texts = view.options.map(action => playText({ game: view, me: 0 }, { action }));
    expect(texts).toHaveLength(decision.options.length);
    for (const text of texts) expect(text.startsWith('买下')).toBe(true);
  });
});

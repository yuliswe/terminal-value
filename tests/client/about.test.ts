import { readFileSync } from 'node:fs';
import type { About } from '#src/client/help/about';
import { SKILL_TEXTS, skillExplained } from '#src/client/help/text/skills';
import { LINK_RULE } from '#src/client/help/text/things';
import { HELP } from '#src/client/help/topics';
import {
  acquireAbout,
  baseAbout,
  cashFlowAbout,
  giveAbout,
  growthAbout,
  industryAbout,
  liquidationAbout,
  linkAbout,
  needAbout,
  reinvestAbout,
  riskAbout,
  skillAbout,
  stageAbout,
  stripAbout,
  terminalAbout,
} from '#src/client/v3/cards/companyAbout';
import { companyNamed } from '#src/v3/cards';
import { COMPANIES } from '#src/v3/data/companies';
import { cashFlowParts } from '#src/v3/rules';
import { toView } from '#src/v3/view';
import { give, scenario } from '#tests/v3/scenario';

const PAY = companyNamed('光年支付');

/** Everything a popup shows before anything is opened. */
function wordsOf({ title, kind, explain, state }: About): string[] {
  const parts = explain.map(part => (typeof part === 'string' ? part : part.text));
  return [title ?? '', kind, ...parts, ...(state ?? [])];
}

describe('the explanation of a skill', () => {
  it('comes in three labelled parts where one is written', () => {
    expect(skillAbout(PAY)).toMatchObject({
      title: '早期收入',
      english: 'Early revenue',
      kind: '公司技能 · 持有时 · 光年支付',
    });
    const labels = skillExplained(PAY).map(part =>
      typeof part === 'string' ? '' : part.label
    );
    expect(labels).toEqual(['这个术语', '在这张牌上', '举个例子']);
  });

  it('is there for every skill, word for word as in the notes', () => {
    const notes: unknown = JSON.parse(
      readFileSync('docs/v3-skill-notes.json', 'utf8')
    );
    expect(SKILL_TEXTS).toEqual(notes);
    const skills = COMPANIES.filter(card => !card.flagship).map(({ skill }) => skill);
    expect(Object.keys(SKILL_TEXTS).sort()).toEqual([...skills].sort());
    for (const card of COMPANIES.filter(({ flagship }) => !flagship))
      for (const part of skillExplained(card))
        expect(typeof part === 'string' ? 0 : part.text.length).toBeGreaterThan(0);
  });

  it('works 早期收入 out the way the engine does', () => {
    const state = scenario(2);
    const pay = give(state, 0, '光年支付');
    // 磐石软件 provides both 数据 and 算力.
    give(state, 0, '磐石软件');
    const parts = cashFlowParts(state.players[0], pay);
    expect(parts).toMatchObject({ printed: -5, growth: 0, links: 4, skill: 4 });
    expect(parts.total).toBe(3);
  });

  it('says whether it works now, and does not ask 早期收入 for its needs', () => {
    const state = scenario(2);
    const seat = state.players[0];
    const stateOf = (name: string) => {
      const holding = give(state, 0, name);
      return skillAbout(companyNamed(name), { holding, seat, playerIndex: 0 })
        .state!.join('');
    };
    expect(stateOf('光年支付')).toContain('不用配齐需要也生效');
    expect(stateOf('天枢精机')).toContain('还没有配齐');
    expect(stateOf('老街影楼')).toContain('没有需要');
  });
});

describe('popups about one thing on a company card', () => {
  it('have something to say on every card, and leave the general rules to the fold', () => {
    const rules = new Set(Object.values(HELP).flatMap(({ body }) => body));
    for (const card of COMPANIES) {
      const state = scenario(2);
      const holding = give(state, 0, card.name);
      const view = toView(state, 0);
      const owned = { holding, seat: view.players[0], playerIndex: 0 };
      const abouts = [undefined, owned].flatMap(own => [
        card.flagship ? linkAbout(card) : skillAbout(card, own),
        stageAbout(card, own),
        cashFlowAbout(view, card, own),
        stripAbout(view, card, own),
        riskAbout(view, card, own),
        liquidationAbout(card, own),
        baseAbout(card, own),
        ...(card.steps1 > 0
          ? [growthAbout(card, own), reinvestAbout(view, card, own)]
          : []),
        ...card.needs.map(need => needAbout(view, card, need, own)),
      ]);
      abouts.push(
        ...(card.acquire ? [acquireAbout(card)] : []),
        industryAbout(view, card),
        terminalAbout(view, owned, '当前终值'),
        ...card.provides.map(element => giveAbout(card, element))
      );
      for (const about of abouts) {
        expect(about.explain.length).toBeGreaterThan(0);
        expect(about.kind).toContain(card.name);
        for (const words of wordsOf(about)) {
          expect(/undefined|NaN|null/.test(words)).toBe(false);
          // What a link is stands in both; the fold leaves out what is said above it.
          expect(words !== LINK_RULE && rules.has(words)).toBe(false);
        }
      }
    }
  });
});

import { SETTLEMENT_STEPS } from '#src/client/help/settlementSteps';
import { HELP, HELP_GROUPS, type HelpTopicId } from '#src/client/help/topics';
import { SLOTS } from '#src/client/v3/labels';
import { MILESTONES } from '#src/v3/data/milestones';
import { ACQUIRE_EFFECTS } from '#src/v3/data/names';
import { P } from '#src/v3/data/params';
import { TILES } from '#src/v3/data/tiles';

const TOPIC_IDS = Object.keys(HELP) as HelpTopicId[];

describe('rules help', () => {
  it('lists every topic exactly once in the index', () => {
    const listed = HELP_GROUPS.flatMap(group => group.topics);
    expect([...listed].sort()).toEqual([...TOPIC_IDS].sort());
  });

  it('gives every topic a title and at least two paragraphs', () => {
    for (const id of TOPIC_IDS) {
      expect(HELP[id].title.length).toBeGreaterThan(0);
      expect(HELP[id].body.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('has no unfilled number in any paragraph', () => {
    const text = TOPIC_IDS.flatMap(id => HELP[id].body).join('\n');
    expect(text.includes('undefined')).toBe(false);
    expect(text.includes('NaN')).toBe(false);
    expect(text.includes('${')).toBe(false);
  });

  it('never repeats a paragraph inside a topic', () => {
    for (const id of TOPIC_IDS)
      expect(new Set(HELP[id].body).size).toBe(HELP[id].body.length);
  });

  it('links only to other topics', () => {
    for (const id of TOPIC_IDS) {
      const related = HELP[id].related ?? [];
      expect(related.includes(id)).toBe(false);
      expect(new Set(related).size).toBe(related.length);
      for (const other of related) expect(HELP).toHaveProperty(other);
    }
  });

  it('has a topic for each of the five actions', () => {
    for (const slot of SLOTS) expect(HELP).toHaveProperty(slot);
  });

  it('explains all ten settlement steps in order', () => {
    const { body } = HELP.settlement;
    expect(SETTLEMENT_STEPS).toHaveLength(10);
    // One line of introduction, then the reports that are turned over before the steps.
    expect(body).toHaveLength(SETTLEMENT_STEPS.length + 2);
    expect(body[1]).toContain('扣着的报告');
    SETTLEMENT_STEPS.forEach((step, index) => {
      expect(body[index + 2].includes(`第 ${index + 1} 步`)).toBe(true);
      expect(body[index + 2].includes(step.name)).toBe(true);
    });
  });

  it('takes its numbers from the game constants', () => {
    expect(HELP.overview.body.join('').includes(`${P.YEARS} 年`)).toBe(true);
    expect(
      HELP.endgame.body.join('').includes(`第 ${P.MSR_END[3]} 张`)
    ).toBe(true);
  });

  it('lists every acquire effect, milestone and philosophy side', () => {
    const effects = HELP.acquireEffect.body.join('');
    for (const { name } of Object.values(ACQUIRE_EFFECTS))
      expect(effects).toContain(name);
    const milestones = HELP.milestone.body.join('');
    for (const { name } of MILESTONES) expect(milestones).toContain(name);
    const sides = HELP.philosophy.body.join('');
    for (const side of TILES.flatMap(tile => tile.sides))
      expect(sides).toContain(side.name);
  });

  it('does not mention the long and short markers of an earlier design', () => {
    const text = JSON.stringify(HELP);
    for (const word of ['多空', '空头', '多头', '押注'])
      expect(text).not.toContain(word);
  });
});

import { HELP, HELP_GROUPS, type HelpTopicId } from '#src/client/help/topics';
import {
  ACTION_SLOTS,
  MAX_YEARS,
  MILESTONES_TO_END,
} from '#src/game/constants';
import { SETTLEMENT_STEPS } from '#src/game/data/settlementSteps';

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
    for (const slot of ACTION_SLOTS) expect(HELP).toHaveProperty(slot);
  });

  it('explains all nine settlement steps in order', () => {
    const { body } = HELP.settlement;
    expect(body).toHaveLength(SETTLEMENT_STEPS.length + 1);
    SETTLEMENT_STEPS.forEach((step, index) => {
      expect(body[index + 1].includes(`第 ${index + 1} 步`)).toBe(true);
      expect(body[index + 1].includes(step.name)).toBe(true);
    });
  });

  it('takes its numbers from the game constants', () => {
    expect(HELP.overview.body.join('').includes(`${MAX_YEARS} 年`)).toBe(true);
    expect(
      HELP.endgame.body.join('').includes(`第 ${MILESTONES_TO_END} 个`)
    ).toBe(true);
  });
});

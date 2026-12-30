import notes from '#docs/v3-skill-notes.json';
import type { Explained } from '#src/client/help/about';
import type { CompanyCard, SkillId } from '#src/v3/types';

export type SkillText = {
  /** What the valuation term means. */
  term: string;
  /** What the skill does on this card, in plain words. */
  card: string;
  /** A worked example with the card's printed numbers. */
  example: string;
};

/**
 * Explanations of the company skills, straight from the file the rules document is written
 * from. They are edited there, never here. A skill missing from it does not compile.
 */
export const SKILL_TEXTS: Record<SkillId, SkillText> = notes;

export function skillExplained(card: CompanyCard): Explained[] {
  // A flagship's link is all said on the card.
  if (card.skill === 'link') return [];
  const text = SKILL_TEXTS[card.skill];
  return [
    { label: '这个术语', text: text.term },
    { label: '在这张牌上', text: text.card },
    { label: '举个例子', text: text.example },
    // One whose rule has changed waits for a new example.
  ].filter(part => part.text !== '');
}

import type { GameView } from '#src/v3/view';

/** What this year's risk appetite is, when it is not the ordinary one. */
export function moodText(appetite: number): string {
  if (appetite === 0) return '';
  return appetite > 0 ? '风险偏好：追捧。' : '风险偏好：避险。';
}

/**
 * Effects of earlier macro cards that still hold. What this year's own card starts is
 * left out: its lasting text already says so.
 */
export function lastingEffects(
  game: Pick<GameView, 'macro' | 'rate' | 'taxCredit' | 'regulation'>
): string[] {
  const { macro, rate, taxCredit, regulation } = game;
  return [
    rate > 0 && macro !== 'hike' && '高利率，每个债务标记每年多付 1 利息。',
    rate < 0 && macro !== 'cut' && '低利率，每个债务标记每年少付 1 利息。',
    taxCredit && macro !== 'tax' && '投资抵免，每家公司每年的再投资 −2，最低 1。',
    regulation && macro !== 'regulate' && '金融监管，放债务标记的门槛提高 2 点现金流。',
  ].filter((line): line is string => typeof line === 'string');
}

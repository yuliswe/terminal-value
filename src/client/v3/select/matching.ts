/**
 * Choosing a move by choosing its cards. A play is one legal move with the cards it uses; everything here works on those card sets alone and knows nothing about what a
 * move does.
 */
type Play = { cards: string[] };

function uses(play: Play, chosen: string[]): boolean {
  return chosen.every(cardId => play.cards.includes(cardId));
}

/** The chosen cards, or none when they no longer lead to any play. */
export function stillValid(plays: Play[], chosen: string[]): string[] {
  return plays.some(play => uses(play, chosen)) ? chosen : [];
}

/** Cards that can be added to the chosen ones and still lead to a play. */
export function selectable(plays: Play[], chosen: string[]): Set<string> {
  const open = plays.filter(play => uses(play, chosen)).flatMap(({ cards }) => cards);
  return new Set(open.filter(cardId => !chosen.includes(cardId)));
}

/** The plays the chosen cards make up exactly. */
export function completed<P extends Play>(plays: P[], chosen: string[]): P[] {
  if (chosen.length === 0) return [];
  return plays.filter(
    play => play.cards.length === chosen.length && uses(play, chosen)
  );
}

/** The plays that use no card at all. */
export function cardless<P extends Play>(plays: P[]): P[] {
  return plays.filter(({ cards }) => cards.length === 0);
}

export function toggled(chosen: string[], cardId: string): string[] {
  return chosen.includes(cardId)
    ? chosen.filter(id => id !== cardId)
    : [...chosen, cardId];
}

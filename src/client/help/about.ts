/** One stretch of an explanation, under a small label when it has one. */
export type Explained = string | { label: string; text: string };

/**
 * What a popup says when it was opened on one particular thing or figure rather than on a
 * question mark. The general rules of its topic are then folded away below it.
 */
export type About = {
  /** Its own name; without one the topic's title stands. */
  title?: string;
  english?: string;
  /** What kind of thing it is and whose, in one short line. */
  kind: string;
  /** What it is and does. */
  explain: Explained[];
  /** How it stands on the table right now, sums included. */
  state?: string[];
};

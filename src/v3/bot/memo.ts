import type { GameState } from '#src/v3/state';

/**
 * One choice looks at hundreds of states, and most of them differ only in who has how much
 * cash. What does not depend on cash is worked out once for each board and kept until the
 * choice is made. Outside a choice nothing is kept, since a state may then be changed.
 */
type Memo = {
  /** The number of each board met so far, by its description and by state. */
  numbers: Map<string, number>;
  boards: WeakMap<GameState, number>;
  values: Map<string, number>;
  /** The table the choice is about, before any move on it is tried out. */
  root: GameState;
};

let memo: Memo | null = null;

/** Runs one choice with everything about each board remembered until it is made. */
export function whileChoosing<T>(root: GameState, choose: () => T): T {
  const outer = memo;
  memo = outer ?? { numbers: new Map(), boards: new WeakMap(), values: new Map(), root };
  try {
    return choose();
  } finally {
    memo = outer;
  }
}

/** The table as it really is while a choice is being made on it, or the one given. */
export function tableNow(state: GameState): GameState {
  return memo?.root ?? state;
}

/** Everything the value of companies depends on; cash and cards in hand are not part of it. */
function describe(state: GameState): string {
  return JSON.stringify([
    state.year,
    state.phase,
    state.multiples,
    state.bases,
    state.rate,
    state.macro,
    state.taxCredit,
    state.regulation,
    state.players.map(player => [
      player.holdings,
      player.sides,
      player.exits,
      player.reorgs,
      player.operatedThisYear,
      player.acquiredThisYear,
      player.issuedEquityThisYear,
    ]),
  ]);
}

function boardOf(state: GameState, { boards, numbers }: Memo): number {
  const known = boards.get(state);
  if (known !== undefined) return known;
  const text = describe(state);
  const board = numbers.get(text) ?? numbers.size;
  numbers.set(text, board);
  boards.set(state, board);
  return board;
}

/** The value of `compute` for this board, which `what` tells apart from others about it. */
export function perBoard(state: GameState, what: string, compute: () => number): number {
  if (!memo) return compute();
  const key = `${what}|${boardOf(state, memo)}`;
  const known = memo.values.get(key);
  if (known !== undefined) return known;
  const value = compute();
  memo.values.set(key, value);
  return value;
}

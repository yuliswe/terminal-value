import { chooseAction } from '#src/v3/bot/choose';
import { applyAction, awaitedPlayer, finalScores } from '#src/v3/game';
import type { Action } from '#src/v3/game';
import { createGame } from '#src/v3/setup';
import type { GameState } from '#src/v3/state';

/** What an action is counted as; the two answers to a takeover are told apart. */
function countedAs(action: Action): string {
  if (action.kind !== 'takeover') return action.kind;
  return action.accept ? 'takeover accepted' : 'takeover pilled';
}

/** Plays whole games between computer players and prints what happened. */
export function playBots(playerCount: number, seed: number): {
  state: GameState;
  kinds: Record<string, number>;
} {
  const players = Array.from({ length: playerCount }, (_, index) => ({
    id: `bot${index}`,
    name: `电脑${index + 1}`,
    isBot: true,
  }));
  let state = createGame({ players, seed });
  const kinds: Record<string, number> = {};
  for (let steps = 0; state.phase !== 'finished'; steps++) {
    if (steps > 5000) throw new Error('The game does not end');
    const index = awaitedPlayer(state);
    if (index === null) break;
    const action = chooseAction(state);
    const counted = countedAs(action);
    kinds[counted] = (kinds[counted] ?? 0) + 1;
    state = applyAction(state, index, action);
  }
  return { state, kinds };
}

const games = Number(process.argv[2] ?? 4);
const playerCount = Number(process.argv[3] ?? 4);
const totals: Record<string, number> = {};
const started = Date.now();
for (let seed = 1; seed <= games; seed++) {
  const { state, kinds } = playBots(playerCount, seed);
  for (const [kind, count] of Object.entries(kinds))
    totals[kind] = (totals[kind] ?? 0) + count;
  const scores = finalScores(state).map(line => line.total);
  const held = state.players.map(player => player.holdings.length).join('/');
  console.info(
    `seed ${seed}: year ${state.year}${state.trigger === null ? '' : ' (triggered)'}`,
    `scores ${scores.join(' ')}`,
    `companies ${held}`,
    `milestones ${state.players.map(player => player.milestones.length).join('/')}`
  );
}
const perSeat = games * playerCount;
console.info(
  Object.entries(totals)
    .map(([kind, count]) => `${kind} ${(count / perSeat).toFixed(1)}`)
    .join(', ')
);
const RAID_KINDS = ['hostile', 'takeover accepted', 'takeover pilled', 'discardRaid'];
console.info(
  'a game:',
  RAID_KINDS.map(kind => `${kind} ${((totals[kind] ?? 0) / games).toFixed(2)}`).join(', ')
);
console.info(`${((Date.now() - started) / games / 1000).toFixed(1)}s a game`);

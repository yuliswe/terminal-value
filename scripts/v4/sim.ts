/**
 * Games between computer players only, and what happened in them.
 * Usage: tsx scripts/v4/sim.ts <players> <games> [seed]
 * Any parameter of scripts/v3/design.mjs can be set for the run from the environment:
 * END_SCORE=600 FLAG_BASE=18 tsx scripts/v4/sim.ts 4 40
 */
import { argv } from 'node:process';
import { applyOverrides } from './overrides';
import { recordGame } from './record';
import { reportLines } from './report';

const [players = 4, games = 40, firstSeed = 1] = argv.slice(2).map(Number);
const changed = applyOverrides();
const started = Date.now();
const records = Array.from({ length: games }, (_, game) =>
  recordGame(players, firstSeed + game)
);
const seconds = (Date.now() - started) / 1000 / games;
console.info(
  `${players} players, ${games} games, seeds ${firstSeed} to ${firstSeed + games - 1}, ${changed.join(' ') || 'starting parameters'}, ${seconds.toFixed(1)}s a game`
);
for (const line of reportLines(records)) console.info(line);

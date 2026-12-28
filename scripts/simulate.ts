/**
 * Plays whole games between computer players and prints summary numbers.
 * Usage: npm run simulate -- [games] [players]
 */
import { argv } from 'node:process';
import { chooseBotAction } from '#src/game/bot/choose';
import { randomBotPlan } from '#src/game/bot/plans';
import { actingPlayer, applyAction } from '#src/game/engine';
import { createGame } from '#src/game/setup';
import type { GameState } from '#src/game/types';

const MAX_MOVES = 5000;

function playGame(seed: number, playerCount: number): GameState {
  let planSeed = seed * 7919;
  const players = Array.from({ length: playerCount }, (_, index) => {
    const roll = randomBotPlan(planSeed);
    planSeed = roll.seed;
    return {
      id: `bot-${index}`,
      name: `Bot ${index + 1}`,
      isBot: true,
      botPlan: roll.plan,
    };
  });
  let state = createGame({ players, seed });
  for (let move = 0; move < MAX_MOVES; move++) {
    const actor = actingPlayer(state);
    if (actor === null) return state;
    state = applyAction(state, actor, chooseBotAction(state, actor));
  }
  throw new Error(`Game with seed ${seed} did not finish`);
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function main(): void {
  const games = Number(argv[2] ?? 100);
  const playerCount = Number(argv[3] ?? 4);
  const scores: number[] = [];
  const years: Record<number, number> = {};
  const winsByPlan: Record<string, { wins: number; games: number }> = {};
  let triggered = 0;
  const started = Date.now();

  for (let seed = 1; seed <= games; seed++) {
    const state = playGame(seed, playerCount);
    const result = state.result!;
    years[state.year] = (years[state.year] ?? 0) + 1;
    if (state.trigger !== null) triggered += 1;
    for (const line of result.scores) {
      scores.push(line.total);
      const plan = state.players[line.playerIndex].botPlan!;
      const key = `${plan.financing}/${plan.picking}/${plan.valuation}`;
      const entry = (winsByPlan[key] ??= { wins: 0, games: 0 });
      entry.games += 1;
      if (result.winners.includes(line.playerIndex))
        entry.wins += 1 / result.winners.length;
    }
  }

  console.info(
    `${games} games, ${playerCount} players, ${Date.now() - started} ms`
  );
  console.info(`average score ${average(scores).toFixed(1)}`);
  console.info(`ended by a player ${((100 * triggered) / games).toFixed(0)}%`);
  console.info('final year', years);
  for (const [plan, entry] of Object.entries(winsByPlan))
    console.info(
      `${plan.padEnd(28)} win ${((100 * entry.wins) / entry.games).toFixed(1)}%  (${entry.games} seats)`
    );
}

main();

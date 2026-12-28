import { chooseBotAction } from '#src/game/bot/choose';
import { randomBotPlan } from '#src/game/bot/plans';
import { ALL_CARD_IDS } from '#src/game/cards';
import { actingPlayer, applyAction } from '#src/game/engine';
import { createGame } from '#src/game/setup';
import type { GameState } from '#src/game/types';

function playBotGame(seed: number, playerCount: number): GameState {
  let planSeed = seed;
  const players = Array.from({ length: playerCount }, (_, index) => {
    const roll = randomBotPlan(planSeed);
    planSeed = roll.seed;
    return {
      id: `b${index}`,
      name: `Bot ${index}`,
      isBot: true,
      botPlan: roll.plan,
    };
  });
  let state = createGame({ players, seed });
  for (let move = 0; move < 5000; move++) {
    const actor = actingPlayer(state);
    if (actor === null) break;
    state = applyAction(state, actor, chooseBotAction(state, actor));
  }
  return state;
}

function allCards(state: GameState): string[] {
  return [
    ...state.deck,
    ...state.discard,
    ...state.market.filter((id): id is string => id !== null),
    ...state.players.flatMap(player => [
      ...player.hand,
      ...player.holdings.map(holding => holding.cardId),
    ]),
  ];
}

describe('computer players', () => {
  it.each([2, 3, 4])('finish a whole %i-player game', playerCount => {
    const state = playBotGame(11, playerCount);
    expect(state.phase).toBe('finished');
    expect(state.result!.winners.length).toBeGreaterThan(0);
    expect(state.year).toBeLessThanOrEqual(10);
  });

  it('never lose or duplicate a card', () => {
    const state = playBotGame(5, 4);
    expect(allCards(state).sort()).toEqual([...ALL_CARD_IDS].sort());
  });

  it('keep every number inside the limits of the rules', () => {
    const state = playBotGame(23, 4);
    for (const player of state.players) {
      expect(player.cash).toBeGreaterThanOrEqual(0);
      expect(player.holdings.length).toBeLessThanOrEqual(5);
      expect(player.milestones.length).toBeLessThanOrEqual(5);
    }
    for (const multiple of Object.values(state.multiples)) {
      expect(multiple).toBeGreaterThanOrEqual(6);
      expect(multiple).toBeLessThanOrEqual(10);
    }
  });
});

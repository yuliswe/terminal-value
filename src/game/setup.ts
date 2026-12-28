import { ALL_CARD_IDS } from '#src/game/cards';
import {
  BASELINE,
  FOUR_PLAYER_SEAT_BONUS,
  MARKET_SIZE,
  MILESTONES_IN_PLAY,
  STARTING_CASH,
  STARTING_HAND,
} from '#src/game/constants';
import { MACROS } from '#src/game/data/macros';
import { MILESTONES } from '#src/game/data/milestones';
import { nextRandom, shuffled } from '#src/game/rng';
import type {
  GameState,
  MacroId,
  MilestoneId,
  Player,
  Philosophies,
} from '#src/game/types';

export type NewPlayer = {
  id: string;
  name: string;
  isBot: boolean;
  botPlan?: Required<Philosophies>;
};

function startingCash(playerCount: number, seatFromStart: number): number {
  const bonus = playerCount === 4 ? FOUR_PLAYER_SEAT_BONUS[seatFromStart] : 0;
  return STARTING_CASH + bonus;
}

function pickMilestones(seed: number): { ids: MilestoneId[]; seed: number } {
  const all = Object.values(MILESTONES);
  const fixed = all.filter(spec => spec.always).map(spec => spec.id);
  const rest = shuffled(
    all.filter(spec => !spec.always).map(spec => spec.id),
    seed
  );
  const ids = [
    ...fixed,
    ...rest.items.slice(0, MILESTONES_IN_PLAY - fixed.length),
  ];
  return { ids, seed: rest.seed };
}

export function createGame(args: {
  players: NewPlayer[];
  seed: number;
}): GameState {
  const { players: newPlayers } = args;
  const count = newPlayers.length;
  if (count < 2 || count > 4) throw new Error('The game takes 2 to 4 players');

  const deckShuffle = shuffled(ALL_CARD_IDS, args.seed);
  const deck = deckShuffle.items;
  const macroShuffle = shuffled(
    Object.keys(MACROS) as MacroId[],
    deckShuffle.seed
  );
  const macroDeck = macroShuffle.items;
  const milestones = pickMilestones(macroShuffle.seed);
  const startRoll = nextRandom(milestones.seed);
  const startIndex = Math.floor(startRoll.value * count);

  const market = Array.from({ length: MARKET_SIZE }, () => deck.pop() ?? null);
  const players: Player[] = newPlayers.map((player, index) => ({
    id: player.id,
    name: player.name,
    isBot: player.isBot,
    // Left out when absent, so the state survives a round trip through JSON.
    ...(player.botPlan ? { botPlan: player.botPlan } : {}),
    cash: startingCash(count, (index - startIndex + count) % count),
    hand: deck.splice(-STARTING_HAND),
    holdings: [],
    debt: 0,
    dilution: 0,
    exits: 0,
    usedSlots: [],
    philosophies: {},
    milestones: [],
    milestonePoints: 0,
  }));
  const macro = macroDeck.pop()!;

  return {
    rng: startRoll.seed,
    players,
    deck,
    discard: [],
    market,
    multiples: { ...BASELINE },
    macroDeck,
    macro,
    year: 1,
    startIndex,
    turn: {
      playerIndex: startIndex,
      actionsDone: 0,
      stage: { kind: 'choose' },
      final: false,
      claimed: false,
      canUndo: false,
    },
    phase: 'playing',
    settlement: null,
    decision: null,
    milestones: milestones.ids,
    claims: {},
    trigger: null,
    finalQueue: [],
    log: [
      {
        year: 1,
        playerIndex: null,
        text: `游戏开始，${players[startIndex].name} 是起始玩家。今年的宏观牌：${MACROS[macro].name}`,
        kind: 'system',
      },
    ],
    result: null,
    checkpoint: null,
  };
}

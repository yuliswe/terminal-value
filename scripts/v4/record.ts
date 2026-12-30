import { chooseAction } from '#src/v3/bot/choose';
import { companyOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { applyAction, awaitedPlayer } from '#src/v3/game';
import type { Action } from '#src/v3/game';
import { driverLimit } from '#src/v3/operate';
import { hasReward, INDUSTRIES, linkOf, scoreOf } from '#src/v3/rules';
import { createGame } from '#src/v3/setup';
import type { Decision, GameState } from '#src/v3/state';
import type { MarketSection, MilestoneId, Player, RewardId } from '#src/v3/types';

/** Where a company came from when a player got it. */
export type Source = 'founder' | 'hand' | 'premium' | 'flagship' | 'player' | 'raid' | 'reorg';

/** One thing that happened in a game, with the year and the player it happened to. */
export type GameEvent = { year: number; player: number } & (
  | { kind: 'purchase'; source: Source; cardId: string; price: number; linked: number }
  | { kind: 'raised'; section: 'companies' | 'flagships'; amount: number; matched: boolean }
  | { kind: 'exit' }
  | { kind: 'soldToPlayer' }
  | { kind: 'milestone'; id: MilestoneId }
  | { kind: 'reward'; id: RewardId }
  | { kind: 'debt' | 'repay' | 'equity' }
  | { kind: 'buyback'; price: number }
  | { kind: 'research'; from: MarketSection | 'deck' | 'report' }
  | { kind: 'bid'; section: MarketSection; amount: number }
  | { kind: 'bidEnd'; section: MarketSection; matched: boolean }
  | { kind: 'raid'; accepted: boolean; lost: number }
  | { kind: 'driver' | 'pass' | 'reorg' }
);

export type GameRecord = {
  state: GameState;
  events: GameEvent[];
  /** Everyone's score at each year end, the first year first. */
  scores: number[][];
  /** Everyone's cash at each year end. */
  cash: number[][];
  /** How many cells each multiple lay off its baseline when each year's actions were done. */
  gaps: number[];
};

type Step = { before: GameState; after: GameState; action: Action; actor: number };

function linkedTo(player: Player, flagshipId: string): number {
  return player.holdings.filter(
    holding => linkOf(player, holding)?.flagshipId === flagshipId
  ).length;
}

/** Companies in front of the player that one of their flagships is helping. */
export function linkedCompanies(player: Player): number {
  return player.holdings.filter(holding => linkOf(player, holding) !== null).length;
}

function pendingOf(state: GameState): Decision | undefined {
  return state.pending[0];
}

/** What kind of purchase put the card in front of its new owner. */
function sourceOf({ before, action }: Step, cardId: string): Source {
  if (action.kind === 'founder') return 'founder';
  if (action.kind === 'reorgBuy') return 'reorg';
  if (action.kind === 'takeover') return 'raid';
  if (action.kind === 'pickOffer') return 'player';
  if (companyOf(cardId).flagship) return 'flagship';
  return before.market.includes(cardId) ? 'premium' : 'hand';
}

function purchases(step: Step): GameEvent[] {
  const { before, after } = step;
  return after.players.flatMap((player, index) =>
    player.holdings
      .filter(
        ({ cardId }) => !before.players[index].holdings.some(held => held.cardId === cardId)
      )
      .map(({ cardId, pricePaid }) => ({
        kind: 'purchase' as const,
        year: before.year,
        player: index,
        source: sourceOf(step, cardId),
        cardId,
        price: pricePaid,
        linked: linkedTo(player, cardId),
      }))
  );
}

/** Rewards used by the purchases of this step: each buyer who needed one to make it. */
function rewardUses(step: Step, bought: GameEvent[]): GameEvent[] {
  const { before, action, actor } = step;
  const at = { year: before.year, player: actor };
  const uses: RewardId[] = bought.flatMap(event => {
    if (event.kind !== 'purchase' || event.player !== actor) return [];
    const decision = pendingOf(before);
    const purchase = decision?.kind === 'raise' || decision?.kind === 'answerRaise'
      ? decision.purchase
      : null;
    const afterExit = purchase ? purchase.afterExit : before.turn?.freeAcquire === true;
    const free = purchase ? purchase.fee === 0 : before.turn?.freeAcquireFee === 0;
    const needed = !free || event.source === 'flagship' || event.source === 'premium';
    return [
      ...(event.source === 'premium' ? (['premium'] as const) : []),
      ...(afterExit && needed && hasReward(before.players[actor], 'rotation')
        ? (['rotation'] as const)
        : []),
    ];
  });
  const turn = before.turn;
  if (action.kind === 'playDriver' && turn && turn.driversPlayed >= driverLimit(before.players[actor]))
    uses.push('combo');
  return uses.map(id => ({ kind: 'reward', id, ...at }));
}

function countedPerPlayer({ before, after }: Step): GameEvent[] {
  return after.players.flatMap((player, index) => {
    const was = before.players[index];
    const at = { year: before.year, player: index };
    return [
      ...Array.from({ length: player.exits - was.exits }, () => ({ kind: 'exit' as const, ...at })),
      ...player.milestones
        .filter(id => !was.milestones.includes(id))
        .map(id => ({ kind: 'milestone' as const, id, ...at })),
    ];
  });
}

function raidEvent({ before, after, action, actor }: Step): GameEvent[] {
  if (action.kind !== 'takeover') return [];
  const lost = scoreOf(before, actor).total - scoreOf(after, actor).total;
  return [{ kind: 'raid', year: before.year, player: actor, accepted: action.accept, lost }];
}

/** What an answer to somebody's bid or raise says about it. */
function answerEvents({ before, action, actor }: Step): GameEvent[] {
  const decision = pendingOf(before);
  const at = { year: before.year, player: actor };
  if (action.kind === 'bid' && decision?.kind === 'bid' && action.amount !== null)
    return [{ kind: 'bid', section: decision.section, amount: action.amount, ...at }];
  if (action.kind === 'answerBid' && decision?.kind === 'answerBid')
    return [{ kind: 'bidEnd', section: decision.section, matched: action.match, ...at }];
  if (action.kind === 'answerRaise' && decision?.kind === 'answerRaise')
    return [
      {
        kind: 'raised',
        section: decision.purchase.section,
        amount: decision.amount,
        matched: action.match,
        ...at,
      },
    ];
  return [];
}

function plainEvents({ before, after, action, actor }: Step): GameEvent[] {
  const at = { year: before.year, player: actor };
  switch (action.kind) {
    case 'issueDebt':
      return [{ kind: 'debt', ...at }];
    case 'lender':
      return action.cardId === null ? [] : [{ kind: 'debt', ...at }];
    case 'repay':
      return [{ kind: 'repay', ...at }];
    case 'issueEquity':
      return [{ kind: 'equity', ...at }];
    case 'buyback':
      return [
        {
          kind: 'buyback',
          price: before.players[actor].cash - after.players[actor].cash,
          ...at,
        },
      ];
    case 'researchMarket':
      return [{ kind: 'research', from: action.section ?? 'companies', ...at }];
    case 'researchDeck':
      return [{ kind: 'research', from: 'deck', ...at }];
    case 'openReport':
      return [{ kind: 'research', from: 'report', ...at }];
    case 'pickOffer':
      return action.buyer === null ? [] : [{ kind: 'soldToPlayer', ...at }];
    case 'playDriver':
      return [{ kind: 'driver', ...at }];
    case 'pass':
      return [{ kind: 'pass', ...at }];
    case 'reorganize':
      return [{ kind: 'reorg', ...at }];
    default:
      return [];
  }
}

function eventsOf(step: Step): GameEvent[] {
  const bought = purchases(step);
  return [
    ...bought,
    ...rewardUses(step, bought),
    ...countedPerPlayer(step),
    ...raidEvent(step),
    ...answerEvents(step),
    ...plainEvents(step),
  ];
}

function gapsOf(state: GameState): number[] {
  return INDUSTRIES.map(
    industry => (state.multiples[industry] - state.bases[industry]) / P.MSTEP
  );
}

/** Plays one game between computer players and writes down what happened in it. */
export function recordGame(playerCount: number, seed: number): GameRecord {
  const players = Array.from({ length: playerCount }, (_, index) => ({
    id: `bot${index}`,
    name: `电脑${index + 1}`,
    isBot: true,
  }));
  let state = createGame({ players, seed });
  const record: GameRecord = { state, events: [], scores: [], cash: [], gaps: [] };
  for (let steps = 0; state.phase !== 'finished'; steps++) {
    if (steps > 5000) throw new Error('The game does not end');
    const actor = awaitedPlayer(state);
    if (actor === null) break;
    const action = chooseAction(state);
    const after = applyAction(state, actor, action);
    record.events.push(...eventsOf({ before: state, after, action, actor }));
    const settled = after.year > state.year || after.phase === 'finished';
    if (settled) {
      record.scores.push(after.players.map((_, index) => scoreOf(after, index).total));
      record.cash.push(after.players.map(player => player.cash));
    }
    if (state.phase === 'playing' && (after.phase !== 'playing' || settled))
      record.gaps.push(...gapsOf(state));
    state = after;
  }
  return { ...record, state };
}

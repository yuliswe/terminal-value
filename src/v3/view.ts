import { awaitedPlayer } from '#src/v3/game';
import type { Action } from '#src/v3/game';
import { legalOptions } from '#src/v3/options';
import { scoreOf } from '#src/v3/rules';
import type { Decision, GameState } from '#src/v3/state';
import type { Player, ScoreLine } from '#src/v3/types';

export type PlayerView = Omit<Player, 'hand'> & {
  /** The viewer's own hand; empty for everyone else. */
  hand: string[];
  handCount: number;
};

export type GameView = Omit<
  GameState,
  | 'rng'
  | 'companyDeck'
  | 'driverDeck'
  | 'milestoneDeck'
  | 'macroDeck'
  | 'players'
  | 'checkpoint'
  | 'steps'
> & {
  players: PlayerView[];
  companyDeckCount: number;
  driverDeckCount: number;
  macrosLeft: number;
  /** The viewer's seat, or null for someone watching. */
  you: number | null;
  /** The seat the game is waiting for. */
  awaited: number | null;
  /** What the viewer may do right now; empty unless the game is waiting for them. */
  options: Action[];
  scores: ScoreLine[];
};

/** Cards a player has drawn and is choosing among are theirs alone to see. */
function hideDrawn(decision: Decision, viewer: number | null): Decision {
  if (decision.kind !== 'keep' || decision.playerIndex === viewer) return decision;
  return { ...decision, options: [] };
}

/** What one player may see: other hands and the order of the decks stay hidden. */
export function toView(state: GameState, viewer: number | null): GameView {
  const {
    rng,
    companyDeck,
    driverDeck,
    milestoneDeck,
    macroDeck,
    players,
    checkpoint,
    steps,
    ...shared
  } = state;
  void rng;
  void milestoneDeck;
  void checkpoint;
  void steps;
  const awaited = awaitedPlayer(state);
  const mine = viewer !== null && viewer === awaited;
  return {
    ...shared,
    pending: shared.pending.map(decision => hideDrawn(decision, viewer)),
    canUndo: shared.canUndo && state.turn?.playerIndex === viewer,
    canRestart: shared.canRestart && state.turn?.playerIndex === viewer,
    players: players.map((player, index) => ({
      ...player,
      hand: index === viewer ? player.hand : [],
      handCount: player.hand.length,
    })),
    companyDeckCount: companyDeck.length,
    driverDeckCount: driverDeck.length,
    macrosLeft: macroDeck.length,
    you: viewer,
    awaited,
    options: mine ? legalOptions(state).map(option => option.action) : [],
    scores: players.map((_, index) => scoreOf(state, index)),
  };
}

import { awaitedPlayer } from '#src/v3/game';
import type { Offered } from '#src/v3/game';
import { type Refused, surveyMoves } from '#src/v3/options';
import { scoreOf } from '#src/v3/rules';
import { openTiles } from '#src/v3/settlement';
import type { Decision, GameState } from '#src/v3/state';
import type { Player, Report, ScoreLine } from '#src/v3/types';

/** One player as the viewer sees them. Of another player's `tiles` only the fixed ones are there. */
export type PlayerView = Omit<Player, 'hand'> & {
  /** The viewer's own hand; empty for everyone else. */
  hand: string[];
  handCount: number;
};

/** An open report. Only its opener is told which card lies face down. */
export type ReportView = Omit<Report, 'cardId'> & { cardId: string | null };

export type GameView = Omit<
  GameState,
  | 'rng'
  | 'companyDeck'
  | 'driverDeck'
  | 'driverDiscard'
  | 'boxedReports'
  | 'reports'
  | 'flagshipDeck'
  | 'macroDeck'
  | 'players'
  | 'checkpoint'
  | 'steps'
> & {
  players: PlayerView[];
  companyDeckCount: number;
  driverDeckCount: number;
  flagshipDeckCount: number;
  /** The driver discards lie face down: only their number is known. */
  driverDiscardCount: number;
  reports: ReportView[];
  macrosLeft: number;
  /** The viewer's seat, or null for someone watching. */
  you: number | null;
  /** The seat the game is waiting for. */
  awaited: number | null;
  /** What the viewer may do right now; empty unless the game is waiting for them. */
  /** What the viewer may do now; each says beforehand when it could not be taken back. */
  options: Offered[];
  /** What the viewer may not do now though it could be tried, with the engine's reason. */
  refused: Refused[];
  scores: ScoreLine[];
};

/** Cards a player has drawn and is choosing among are theirs alone to see. */
function hideDrawn(decision: Decision, viewer: number | null): Decision {
  if (decision.kind !== 'keep' || decision.playerIndex === viewer) return decision;
  return { ...decision, options: [] };
}

function hideReport(report: Report, viewer: number | null): ReportView {
  return { ...report, cardId: report.opener === viewer ? report.cardId : null };
}

/** Which tiles somebody was dealt and has not fixed yet is theirs alone to know. */
function fixedTiles(player: Player): Player['tiles'] {
  const open = openTiles(player);
  return player.tiles.filter(tile => !open.includes(tile));
}

/** What one player may see: other hands, open tiles and the order of the decks stay hidden. */
export function toView(state: GameState, viewer: number | null): GameView {
  const {
    rng,
    companyDeck,
    driverDeck,
    driverDiscard,
    boxedReports,
    reports,
    flagshipDeck,
    macroDeck,
    players,
    checkpoint,
    steps,
    ...shared
  } = state;
  void rng;
  void boxedReports;
  void checkpoint;
  void steps;
  const awaited = awaitedPlayer(state);
  const mine = viewer !== null && viewer === awaited;
  const moves = mine ? surveyMoves(state) : { options: [], refused: [] };
  return {
    ...shared,
    pending: shared.pending.map(decision => hideDrawn(decision, viewer)),
    canUndo: shared.canUndo && state.turn?.playerIndex === viewer,
    canRestart: shared.canRestart && state.turn?.playerIndex === viewer,
    players: players.map((player, index) => ({
      ...player,
      hand: index === viewer ? player.hand : [],
      tiles: index === viewer ? player.tiles : fixedTiles(player),
      handCount: player.hand.length,
    })),
    companyDeckCount: companyDeck.length,
    driverDeckCount: driverDeck.length,
    flagshipDeckCount: flagshipDeck.length,
    driverDiscardCount: driverDiscard.length,
    reports: reports.map(report => hideReport(report, viewer)),
    macrosLeft: macroDeck.length,
    you: viewer,
    awaited,
    options: moves.options.map(option => option.action),
    refused: moves.refused,
    scores: players.map((_, index) => scoreOf(state, index)),
  };
}

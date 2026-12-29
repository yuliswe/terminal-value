import { REPORT_CARDS } from '#src/v3/cards';
import type { GameState } from '#src/v3/state';

/**
 * Fills in what a game saved before research reports, sale inquiries and reorganizations
 * lacks. No report was dealt into such a game, so all of them count as in the box.
 */
function withDefaults(game: GameState): GameState {
  const saved: Partial<GameState> = game;
  return {
    ...game,
    reports: saved.reports ?? [],
    settledReports: saved.settledReports ?? [],
    boxedReports: saved.boxedReports ?? REPORT_CARDS.map(card => card.id),
    players: game.players.map(player => ({
      ...player,
      reorgs: (player as Partial<typeof player>).reorgs ?? 0,
    })),
  };
}

function upgradeSnapshot(saved: string): string {
  return JSON.stringify(withDefaults(JSON.parse(saved) as GameState));
}

/** Brings a saved game up to date, with the earlier states it can still go back to. */
export function upgradeGame(game: GameState): GameState {
  return {
    ...withDefaults(game),
    checkpoint: game.checkpoint ? upgradeSnapshot(game.checkpoint) : null,
    steps: game.steps.map(upgradeSnapshot),
  };
}

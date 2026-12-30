import { REPORT_CARDS } from '#src/v3/cards';
import { MILESTONES } from '#src/v3/data/milestones';
import { P } from '#src/v3/data/params';
import { drawDriver } from '#src/v3/decks';
import { dealMilestones } from '#src/v3/milestones';
import { shuffled } from '#src/v3/rng';
import { upgradesOf } from '#src/v3/rules';
import { FLAGSHIPS } from '#src/v3/setup';
import { newTurn } from '#src/v3/state';
import type { Decision, GameState, Settlement } from '#src/v3/state';
import type { Holding, MilestoneId, Player } from '#src/v3/types';

/** What only a game saved by the third edition has. */
type ThirdEdition = { trigger?: number | null };
const DROPPED = ['trigger', 'finalQueue', 'milestoneDeck', 'milestoneDiscard'];

function withoutDropped(game: GameState): GameState {
  const kept = Object.entries(game).filter(([key]) => !DROPPED.includes(key));
  return Object.fromEntries(kept) as GameState;
}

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

function isThirdEdition(game: GameState): boolean {
  return (game as Partial<GameState>).flagshipMarket === undefined;
}

/** Whether it upgraded with this owner is not on record, so an upgraded company counts. */
function upgradedHolding(holding: Holding): Holding {
  return { ...holding, raisedHere: upgradesOf(holding) > 0 };
}

/** The old milestones are gone from the game, and with them their points. */
function upgradedPlayer(player: Player): Player {
  return {
    ...player,
    holdings: player.holdings.map(upgradedHolding),
    milestones: [],
  };
}

/** Bids of the third edition are always for a company card. */
function upgradedDecision(decision: Decision): Decision {
  return decision.kind === 'bid' || decision.kind === 'answerBid'
    ? { ...decision, section: 'companies' }
    : decision;
}

/** The settlement has lost its first step, so every other one moves up. */
function upgradedSettlement(settlement: Settlement | null): Settlement | null {
  if (!settlement) return null;
  return settlement.step === 1
    ? { ...settlement, offset: 0 }
    : { ...settlement, step: settlement.step - 1 };
}

/** A game whose end was already triggered is over: its last actions are no longer in the rules. */
function endedIfTriggered(game: GameState, trigger: number | null): GameState {
  return trigger === null
    ? game
    : { ...game, phase: 'finished', turn: null, pending: [], settlement: null };
}

/**
 * A third edition game gets the two new sections of the market and three milestones of the
 * new kind. It keeps no earlier states: they would be dealt other cards than it was.
 */
function toFourthEdition(game: GameState): GameState {
  const flagships = shuffled(FLAGSHIPS, game.rng);
  const milestones = shuffled<MilestoneId>(
    MILESTONES.map(spec => spec.id),
    flagships.seed
  );
  const state: GameState = {
    ...game,
    rng: milestones.seed,
    players: game.players.map(upgradedPlayer),
    flagshipMarket: flagships.items.splice(-P.MKT_FLAG),
    flagshipDeck: flagships.items,
    removedFlagships: [],
    driverDeck: [...game.driverDeck],
    driverDiscard: [...game.driverDiscard],
    milestoneRow: dealMilestones(milestones.items),
    pending: game.pending.map(upgradedDecision),
    settlement: upgradedSettlement(game.settlement),
    turn: game.turn && { ...newTurn(game.turn.playerIndex), ...game.turn },
    checkpoint: null,
    steps: [],
    canUndo: false,
    canRestart: false,
  };
  state.driverMarket = Array.from({ length: P.MKT_DRV }, () => drawDriver(state));
  const { trigger = null } = game as ThirdEdition;
  return endedIfTriggered(withoutDropped(state), trigger);
}

function upgradeSnapshot(saved: string): string {
  return JSON.stringify(withDefaults(JSON.parse(saved) as GameState));
}

/** Brings a saved game up to date, with the earlier states it can still go back to. */
export function upgradeGame(game: GameState): GameState {
  if (isThirdEdition(game)) return toFourthEdition(withDefaults(game));
  return {
    ...withDefaults(game),
    checkpoint: game.checkpoint ? upgradeSnapshot(game.checkpoint) : null,
    steps: game.steps.map(upgradeSnapshot),
  };
}

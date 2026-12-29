import {
  acquireFromHand,
  answerTakeover,
  discardRaid,
  hostileOffer,
  pickMarket,
  useLender,
} from '#src/v3/acquire';
import { liquidateCompany, sellCompany } from '#src/v3/exit';
import { issueDebt, issueEquity, repayDebt } from '#src/v3/finance';
import { chooseSpinout } from '#src/v3/growth';
import { accelerate, playDriver, useSkill } from '#src/v3/operate';
import type { DriverPlay, SkillUse } from '#src/v3/operate';
import { cancelOrder, placeOrder } from '#src/v3/orders';
import { buyAfterReorg, reorganize } from '#src/v3/reorganize';
import {
  answerBid,
  followReport,
  keepCards,
  openReport,
  placeBid,
  researchDeck,
  researchMarket,
} from '#src/v3/research';
import type { ReportOpening } from '#src/v3/research';
import { makeOffer, pickOffer } from '#src/v3/sale';
import { scoreOf } from '#src/v3/rules';
import {
  discardCards,
  finishReinvest,
  flipTile,
  forcedLiquidation,
  reinvest,
  runSettlement,
} from '#src/v3/settlement';
import type { ReinvestChoice } from '#src/v3/settlement';
import { chooseFounder } from '#src/v3/setup';
import type { DecisionKind, GameState } from '#src/v3/state';
import { endTurn, passAction } from '#src/v3/turn';
import type {
  ActionSlot,
  Element,
  MilestoneId,
  ScoreLine,
  SideId,
  TileId,
} from '#src/v3/types';

/** Things the player whose turn it is may do. */
export type TurnAction =
  | { kind: 'pass'; slot: ActionSlot }
  | { kind: 'researchMarket'; marketIndex: number }
  | { kind: 'researchDeck' }
  /** 起手: a card face down as a report on an industry, instead of taking cards. */
  | ({ kind: 'openReport' } & ReportOpening)
  | { kind: 'acquire'; cardId: string; illiquidity?: boolean }
  | { kind: 'hostile'; owner: number; cardId: string; offer: number }
  /** Swaps a 恶意收购 card for a new driver card, outside the five actions. */
  | { kind: 'discardRaid' }
  | ({ kind: 'playDriver' } & DriverPlay)
  | ({ kind: 'useSkill' } & SkillUse)
  | { kind: 'accelerate'; cardId: string }
  | { kind: 'issueDebt'; cardId: string }
  | { kind: 'issueEquity'; cardId: string }
  | { kind: 'repay'; cardId: string }
  | {
      kind: 'sell';
      cardId: string;
      controlPremium?: boolean;
      /** Only on an option: other players will be asked for offers, so it is final. */
      asks?: true;
    }
  | { kind: 'liquidate'; cardId: string }
  | {
      kind: 'order';
      cardId: string;
      need: Element;
      supplier: number;
      supplierCardId: string;
    }
  | { kind: 'cancelOrder'; cardId: string; need: Element }
  /** 破产重组: start again from nothing, instead of an action. */
  | { kind: 'reorganize' }
  | { kind: 'endTurn'; claim?: MilestoneId };

/** Answers to the decision the game is waiting for. */
export type DecisionAction =
  | { kind: 'founder'; cardId: string }
  | { kind: 'bid'; amount: number | null }
  | { kind: 'answerBid'; match: boolean }
  | { kind: 'keep'; cardIds: string[] }
  | { kind: 'follow'; amount: number | null }
  | { kind: 'offer'; amount: number | null }
  /** The seat of the player who buys the company, or null for the bank. */
  | { kind: 'pickOffer'; buyer: number | null }
  | { kind: 'reorgBuy'; cardId: string }
  | { kind: 'pickMarket'; marketIndex: number | null }
  | { kind: 'lender'; cardId: string | null }
  | { kind: 'takeover'; accept: boolean }
  | { kind: 'spinout'; cardId: string }
  | ({ kind: 'reinvest' } & ReinvestChoice)
  | { kind: 'finishReinvest' }
  | { kind: 'default'; cardId: string }
  | { kind: 'tile'; tile: TileId; side: SideId }
  | { kind: 'discard'; cardIds: string[] };

export type Action = TurnAction | DecisionAction;

/** Which pending decision each answer belongs to. */
const ANSWERS: Record<DecisionAction['kind'], DecisionKind> = {
  founder: 'founder',
  bid: 'bid',
  answerBid: 'answerBid',
  keep: 'keep',
  follow: 'follow',
  offer: 'offer',
  pickOffer: 'pickOffer',
  reorgBuy: 'reorgBuy',
  pickMarket: 'pickMarket',
  lender: 'lender',
  takeover: 'takeover',
  spinout: 'spinout',
  reinvest: 'reinvest',
  finishReinvest: 'reinvest',
  default: 'default',
  tile: 'tile',
  discard: 'discard',
};

function isAnswer(action: Action): action is DecisionAction {
  return action.kind in ANSWERS;
}

/** The player the game is waiting for, or null once it is over. */
export function awaitedPlayer(state: GameState): number | null {
  const [decision] = state.pending;
  if (decision) return decision.playerIndex;
  return state.turn?.playerIndex ?? null;
}

function answer(state: GameState, action: DecisionAction): void {
  switch (action.kind) {
    case 'founder':
      return chooseFounder(state, action.cardId);
    case 'bid':
      return placeBid(state, action.amount);
    case 'answerBid':
      return answerBid(state, action.match);
    case 'keep':
      return keepCards(state, action.cardIds);
    case 'follow':
      return followReport(state, action.amount);
    case 'offer':
      return makeOffer(state, action.amount);
    case 'pickOffer':
      return pickOffer(state, action.buyer);
    case 'reorgBuy':
      return buyAfterReorg(state, action.cardId);
    case 'pickMarket':
      return pickMarket(state, action.marketIndex);
    case 'lender':
      return useLender(state, action.cardId);
    case 'takeover':
      return answerTakeover(state, action.accept);
    case 'spinout':
      return chooseSpinout(state, action.cardId);
    case 'reinvest':
      return reinvest(state, action);
    case 'finishReinvest':
      return finishReinvest(state);
    case 'default':
      return forcedLiquidation(state, action.cardId);
    case 'tile':
      return flipTile(state, action.tile, action.side);
    case 'discard':
      return discardCards(state, action.cardIds);
  }
}

function act(state: GameState, index: number, action: TurnAction): void {
  switch (action.kind) {
    case 'pass':
      return passAction(state, index, action.slot);
    case 'researchMarket':
      return researchMarket(state, index, action.marketIndex);
    case 'researchDeck':
      return researchDeck(state, index);
    case 'openReport':
      return openReport(state, index, action);
    case 'reorganize':
      return reorganize(state, index);
    case 'acquire':
      return acquireFromHand(state, index, action.cardId, action.illiquidity);
    case 'hostile':
      return hostileOffer(state, index, action);
    case 'discardRaid':
      return discardRaid(state, index);
    case 'playDriver':
      return playDriver(state, index, action);
    case 'useSkill':
      return useSkill(state, index, action);
    case 'accelerate':
      return accelerate(state, index, action.cardId);
    case 'issueDebt':
      return issueDebt(state, index, action.cardId);
    case 'issueEquity':
      return issueEquity(state, index, action.cardId);
    case 'repay':
      return repayDebt(state, index, action.cardId);
    case 'sell':
      return sellCompany(state, index, action.cardId, action.controlPremium);
    case 'liquidate':
      return liquidateCompany(state, index, action.cardId);
    case 'order':
      return placeOrder(state, index, action);
    case 'cancelOrder':
      return cancelOrder(state, index, action.cardId, action.need);
    case 'endTurn':
      return endTurn(state, index, action.claim);
  }
}

function perform(
  current: GameState,
  playerIndex: number,
  action: Action
): GameState {
  const state = structuredClone(current);
  if (isAnswer(action)) {
    const [decision] = state.pending;
    if (decision?.kind !== ANSWERS[action.kind])
      throw new Error('The game is not waiting for that');
    if (decision.playerIndex !== playerIndex)
      throw new Error('That decision is not yours');
    answer(state, action);
  } else act(state, playerIndex, action);
  runSettlement(state);
  return state;
}

/** Going back within a turn: one move, or everything since the last checkpoint. */
export type BackAction = { kind: 'undo' } | { kind: 'restart' };

/** The state without its own history, so that one snapshot never holds another. */
function snapshot(state: GameState): string {
  return JSON.stringify({
    ...state,
    checkpoint: null,
    steps: [],
    canUndo: false,
    canRestart: false,
  });
}

/** Whether a card was drawn or turned up, which nobody can take back. */
function revealed(before: GameState, after: GameState): boolean {
  return (
    before.rng !== after.rng ||
    before.driverDeck.length !== after.driverDeck.length ||
    before.companyDeck.length !== after.companyDeck.length ||
    before.milestoneDeck.length !== after.milestoneDeck.length
  );
}

/** Moves that are final even when no card happened to be drawn and nobody could answer. */
const FINAL = new Set<Action['kind']>(['openReport', 'reorganize']);

function sameTurn(before: GameState, after: GameState): boolean {
  return (
    before.turn?.playerIndex === after.turn?.playerIndex &&
    before.turnNumber === after.turnNumber &&
    before.year === after.year &&
    before.finalQueue.length === after.finalQueue.length
  );
}

/** Forgets everything that could be taken back; `checkpoint` is where a restart goes now. */
function startHistory(state: GameState, checkpoint: string | null): void {
  state.checkpoint = checkpoint;
  state.steps = [];
  state.canUndo = false;
  state.canRestart = false;
}

/** Remembers the move just made, or moves the checkpoint up when it cannot be undone. */
function recordStep(
  before: GameState,
  after: GameState,
  playerIndex: number,
  { kind }: Action
): void {
  if (after.phase !== 'playing' || after.pending.length > 0) {
    startHistory(after, null);
    return;
  }
  const final =
    before.checkpoint === null ||
    FINAL.has(kind) ||
    !sameTurn(before, after) ||
    revealed(before, after) ||
    after.turn?.playerIndex !== playerIndex;
  if (final) {
    startHistory(after, snapshot(after));
    return;
  }
  after.steps = [...before.steps, snapshot(before)];
  after.canUndo = true;
  after.canRestart = true;
}

/** Takes back the last move, or all of them since the checkpoint. */
function goBack(
  state: GameState,
  playerIndex: number,
  { kind }: BackAction
): GameState {
  if (state.turn?.playerIndex !== playerIndex || state.pending.length > 0)
    throw new Error('Not your turn');
  const { checkpoint } = state;
  const steps = kind === 'undo' ? state.steps.slice(0, -1) : [];
  const target = kind === 'undo' ? state.steps.at(-1) : checkpoint;
  const possible = kind === 'undo' ? state.canUndo : state.canRestart;
  if (!possible || !target) throw new Error('Nothing to take back');
  return {
    ...(JSON.parse(target) as GameState),
    checkpoint,
    steps,
    canUndo: steps.length > 0,
    canRestart: target !== checkpoint,
  };
}

/**
 * Applies one player's action and returns the new state; the state passed in is left
 * untouched, so an illegal action that throws changes nothing.
 */
export function applyAction(
  current: GameState,
  playerIndex: number,
  action: Action | BackAction
): GameState {
  if (current.phase === 'finished') throw new Error('The game is over');
  if (action.kind === 'undo' || action.kind === 'restart')
    return goBack(current, playerIndex, action);
  const state = perform(current, playerIndex, action);
  recordStep(current, state, playerIndex, action);
  return state;
}

/** Everyone's score sheet, best first; ties go to the player with more cash. */
export function finalScores(state: GameState): ScoreLine[] {
  return state.players
    .map((_, index) => scoreOf(state, index))
    .sort((a, b) => b.total - a.total || b.cash - a.cash);
}

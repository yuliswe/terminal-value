import type {
  ActionSlot,
  Industry,
  MacroId,
  MilestoneId,
  Player,
  RateRegime,
  Report,
  Stake,
  Table,
} from '#src/v3/types';

/** A choice the game is waiting for before anything else can happen. */
export type Decision =
  /** Buy one of the two company cards drawn at setup. */
  | { kind: 'founder'; playerIndex: number; options: string[] }
  /** Bid for the market card another player is researching, or let it go. */
  | {
      kind: 'bid';
      playerIndex: number;
      initiator: number;
      marketIndex: number;
      /** Players still to be asked after this one, in order. */
      queue: number[];
      high: { playerIndex: number; amount: number } | null;
    }
  /** The researching player matches the highest bid or lets the card go. */
  | {
      kind: 'answerBid';
      playerIndex: number;
      marketIndex: number;
      bidder: number;
      amount: number;
    }
  /** Keep some of the driver cards just drawn; the rest are discarded. */
  | { kind: 'keep'; playerIndex: number; options: string[]; keep: number }
  /** 捡漏: take a company card from the public market, unopposed. */
  | { kind: 'pickMarket'; playerIndex: number }
  /** 授信: issue debt at once on any company that can carry it. */
  | { kind: 'lender'; playerIndex: number }
  /** The owner sells to the hostile bidder or swallows a poison pill. */
  | {
      kind: 'takeover';
      playerIndex: number;
      attacker: number;
      cardId: string;
      offer: number;
      /** Poison pill markers a refusal costs, fixed by the offer. */
      pillMarkers: number;
      /** What playing the card cost; rooms saved before cards of 0 could cost lack it. */
      cardCost?: number;
    }
  /** Put money on the report just opened, or stay out. */
  | {
      kind: 'follow';
      playerIndex: number;
      reportIndex: number;
      /** Players still to be asked after this one, in order. */
      queue: number[];
    }
  /** Offer more than the ask for a company another player is selling, or stay out. */
  | {
      kind: 'offer';
      playerIndex: number;
      seller: number;
      cardId: string;
      /** What the bank would pay for it, before debts. */
      ask: number;
      /** The highest offer this player may make. */
      most: number;
      queue: number[];
      offers: Stake[];
    }
  /** The seller takes one of the offers, or the bank's price. */
  | {
      kind: 'pickOffer';
      playerIndex: number;
      cardId: string;
      ask: number;
      offers: Stake[];
    }
  /** Bankruptcy reorganization: buy one of the companies turned up. */
  | { kind: 'reorgBuy'; playerIndex: number; options: string[] }
  /** 技术转让: put an efficiency marker on another of your companies. */
  | { kind: 'spinout'; playerIndex: number; sourceCardId: string }
  /** Fiscal settlement, step 4: pay reinvestments one at a time, then finish. */
  | { kind: 'reinvest'; playerIndex: number }
  /** Step 6: liquidate companies until the cash on hand is no longer negative. */
  | { kind: 'default'; playerIndex: number }
  /** Step 9: commit one philosophy tile to one of its sides. */
  | { kind: 'tile'; playerIndex: number }
  /** Step 10: discard down to the hand limit. */
  | { kind: 'discard'; playerIndex: number; count: number };

export type DecisionKind = Decision['kind'];

/** What the player whose turn it is has done with it so far. */
export type Turn = {
  playerIndex: number;
  /** The action this turn is spent on, once its first step is taken. */
  slot: ActionSlot | null;
  /** Nothing more can be done with the action: it was a pass, or it is a one-step action already carried out. */
  closed: boolean;
  driversPlayed: number;
  skillsUsed: number;
  accelerated: boolean;
  issued: boolean;
  /** An exit this turn opened the way to buy one company from hand at once. */
  freeAcquire: boolean;
};

/** Where the fiscal settlement stands; it stops whenever a player has to choose. */
export type Settlement = {
  step: number;
  /** Players already through this step, counted from the start player. */
  offset: number;
  /** What each company paid its owner in step 3, by card. */
  incomes: Record<string, number>;
  /** Players who have used their once-a-year reinvestment discounts. */
  compoundUsed: number[];
  spillUsed: number[];
};

export type LogEntry = {
  year: number;
  playerIndex: number | null;
  text: string;
  kind: 'action' | 'settlement' | 'system';
};

export type GameState = {
  rng: number;
  players: Player[];
  /** Company cards only refill the public market. */
  companyDeck: string[];
  companyDiscard: string[];
  /** Driver cards are what a research action draws. */
  driverDeck: string[];
  driverDiscard: string[];
  market: (string | null)[];
  /** Research reports lying face down, in the order they were opened this year. */
  reports: Report[];
  /** Reports revealed as real; they are out of the game for good. */
  settledReports: string[];
  /** Reports that are not in play this game. Nobody is told which they are. */
  boxedReports: string[];
  multiples: Record<Industry, number>;
  bases: Record<Industry, number>;
  rate: RateRegime;
  macroDeck: MacroId[];
  macro: MacroId;
  taxCredit: boolean;
  regulation: boolean;
  year: number;
  startIndex: number;
  phase: 'founding' | 'playing' | 'settlement' | 'finished';
  /** Turns taken this year; each player takes three. */
  turnNumber: number;
  turn: Turn | null;
  /** Choices being waited for; the first one must be answered before anything else. */
  pending: Decision[];
  settlement: Settlement | null;
  /** Milestones face up, the one that has lain longest first. */
  milestoneRow: MilestoneId[];
  milestoneDeck: MilestoneId[];
  milestoneDiscard: MilestoneId[];
  trigger: number | null;
  /** After the end is triggered: players who still have their one last action. */
  finalQueue: number[];
  log: LogEntry[];
  /**
   * The turn as it stood at the last point that cannot be taken back: its start, a card
   * drawn or turned up, another player's answer. A restart returns here.
   */
  checkpoint: string | null;
  /** The turn as it stood before each move since the checkpoint, oldest first. */
  steps: string[];
  /** Whether the last move alone can be taken back. */
  canUndo: boolean;
  /** Whether everything since the checkpoint can be taken back. */
  canRestart: boolean;
};

/** The public part of the state the rule queries read. */
export function tableOf(state: GameState): Table {
  return state;
}

export function newTurn(playerIndex: number): Turn {
  return {
    playerIndex,
    slot: null,
    closed: false,
    driversPlayed: 0,
    skillsUsed: 0,
    accelerated: false,
    issued: false,
    freeAcquire: false,
  };
}

export function decisionOf<K extends DecisionKind>(
  state: GameState,
  kind: K
): Extract<Decision, { kind: K }> {
  const [head] = state.pending;
  if (head?.kind !== kind) throw new Error(`The game is not waiting for ${kind}`);
  return head as Extract<Decision, { kind: K }>;
}

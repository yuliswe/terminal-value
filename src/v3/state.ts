import type {
  ActionSlot,
  DirectSection,
  Industry,
  MacroId,
  MarketSection,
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
      section: MarketSection;
      marketIndex: number;
      /** Players still to be asked after this one, in order. */
      queue: number[];
      high: { playerIndex: number; amount: number } | null;
    }
  /** The researching player matches the highest bid or lets the card go. */
  | {
      kind: 'answerBid';
      playerIndex: number;
      section: MarketSection;
      marketIndex: number;
      bidder: number;
      amount: number;
    }
  /** Offer to pay extra for the card another player is buying from the market, or let it be. */
  | {
      kind: 'raise';
      playerIndex: number;
      purchase: DirectPurchase;
      /** Players still to be asked after this one, in order. */
      queue: number[];
      high: Stake | null;
    }
  /** The buyer pays as much extra to the bank, or lets the highest raiser have the card. */
  | {
      kind: 'answerRaise';
      playerIndex: number;
      purchase: DirectPurchase;
      raiser: number;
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
  /** Fiscal settlement, step 3: pay reinvestments one at a time, then finish. */
  | { kind: 'reinvest'; playerIndex: number }
  /** Step 5: liquidate companies until the cash on hand is no longer negative. */
  | { kind: 'default'; playerIndex: number }
  /** Step 8: commit one philosophy tile to one of its sides. */
  | { kind: 'tile'; playerIndex: number }
  /** Step 9: discard down to the hand limit. */
  | { kind: 'discard'; playerIndex: number; count: number };

/** A card being bought straight from the public market, as its buyer announced it. */
export type DirectPurchase = {
  buyer: number;
  section: DirectSection;
  marketIndex: number;
  cardId: string;
  /** The buyer's price by the rules, before anybody raises. */
  price: number;
  /** 流动性折价 is shown with the announcement and played when the purchase goes through. */
  illiquidity: boolean;
  /** Bought with the purchase an exit allows, not with the acquire action. */
  afterExit: boolean;
  /** What buying after an exit costs on top, paid with the price. */
  fee: number;
};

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
  /** Companies this finance action issued equity on, and those it bought a marker back on. */
  issuedOn: string[];
  boughtBack: string[];
  /** An exit this turn opened the way to buy one company at once. */
  freeAcquire: boolean;
  /** What that purchase costs on top: 资产轮动 pays, the older ways to it do not. */
  freeAcquireFee: number;
};

/** Where the fiscal settlement stands; it stops whenever a player has to choose. */
export type Settlement = {
  step: number;
  /** Players already through this step, counted from the start player. */
  offset: number;
  /** What each company paid its owner in step 2, by card. */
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
  /** The public market: companies, driver cards and flagships, each a section of its own. */
  market: (string | null)[];
  driverMarket: (string | null)[];
  flagshipMarket: (string | null)[];
  /** Flagships only come from here, and never come back once they leave a player. */
  flagshipDeck: string[];
  removedFlagships: string[];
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
  /** The three milestones of this game, one for each reward; they never change. */
  milestoneRow: MilestoneId[];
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
    issuedOn: [],
    boughtBack: [],
    freeAcquire: false,
    freeAcquireFee: 0,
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

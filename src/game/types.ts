export type Industry = 'tech' | 'consumer' | 'finance' | 'resources';
export type Stage = 'startup' | 'growth' | 'mature' | 'decline';

export type SkillId =
  | 'cashBurn'
  | 'employeeOptions'
  | 'operatingLeverage'
  | 'firstMover'
  | 'netOperatingLosses'
  | 'networkEffect'
  | 'brand'
  | 'retainedEarnings'
  | 'financingRound'
  | 'takeoverTarget'
  | 'verticalIntegration'
  | 'netCash'
  | 'buyback'
  | 'moat'
  | 'lowBeta'
  | 'sumOfTheParts'
  | 'license'
  | 'crossHoldings'
  | 'collateral'
  | 'creditRating'
  | 'managementChange'
  | 'cyclical'
  | 'reserves'
  | 'defensive'
  | 'financialLeverage'
  | 'consolidation'
  | 'shellCompany'
  | 'turnaround'
  | 'longTail'
  | 'hiddenAssets';

export type DriverType =
  | 'margin'
  | 'scale'
  | 'wacc'
  | 'moat'
  | 'rnd'
  | 'synergy'
  | 'restructure'
  | 'normalize'
  | 'workingCapital'
  | 'dividend'
  | 'dueDiligence'
  | 'controlPremium'
  | 'illiquidity'
  | 'upgrade'
  | 'short'
  | 'downgrade';

export type MacroId =
  | 'hike'
  | 'cut'
  | 'inflation'
  | 'taxCut'
  | 'recession'
  | 'boom'
  | 'bubble'
  | 'burst'
  | 'consumerUpgrade'
  | 'creditCrunch'
  | 'panic'
  | 'calm'
  | `headwind-${Industry}`
  | `tailwind-${Industry}`;

export type MilestoneId =
  | 'scale'
  | 'capital'
  | 'cashCow'
  | 'growthEngine'
  | 'steady'
  | 'leader'
  | 'diversified'
  | 'lifecycle'
  | 'star'
  | 'coverage'
  | 'exits4'
  | 'exits6';

export type ActionSlot =
  'research' | 'acquire' | 'operate' | 'finance' | 'exit';

export type CompanyCard = {
  kind: 'company';
  id: string;
  name: string;
  industry: Industry;
  stage: Stage;
  cashFlow: number;
  risk: number;
  growthCap: number;
  reinvestCost: number;
  liquidation: number;
  priceBase: number;
  skill?: SkillId;
};

export type DriverCard = { kind: 'driver'; id: string; type: DriverType };
export type Card = CompanyCard | DriverCard;

export type DriverSpec = {
  type: DriverType;
  name: string;
  english: string;
  copies: number;
  cost: number;
  timing: 'operate' | 'sell' | 'acquire';
  text: string;
  term: string;
  conflict: boolean;
};

export type MacroSpec = {
  id: MacroId;
  name: string;
  english: string;
  structural: boolean;
  multiples: Partial<Record<Industry, number>>;
  text: string;
};

export type MilestoneSpec = {
  id: MilestoneId;
  name: string;
  text: string;
  always: boolean;
};

export type SettlementStepSpec = {
  name: string;
  english: string;
  text: string;
};

export type FinancingSide = 'leverage' | 'equity';
export type PickingSide = 'growth' | 'value';
export type ValuationSide = 'intrinsic' | 'market';
export type PhilosophyTile = 'financing' | 'picking' | 'valuation';
export type PhilosophySide = FinancingSide | PickingSide | ValuationSide;

export type Philosophies = {
  financing?: FinancingSide;
  picking?: PickingSide;
  valuation?: ValuationSide;
};

export type PhilosophySpec = {
  tile: PhilosophyTile;
  name: string;
  sides: {
    id: PhilosophySide;
    name: string;
    english: string;
    lines: { label: string; text: string }[];
  }[];
};

/** A company a player owns, with the markers that sit on its card. */
export type Holding = {
  cardId: string;
  growth: number;
  efficiency: number;
  impairment: number;
  /** Net risk change from driver cards, skills and short reports. */
  riskMod: number;
  moat: boolean;
  restructured: boolean;
  /** Bought this year: lies sideways, cannot be exited, scores at cost. */
  isNew: boolean;
  /** Cash paid for it while it is new: price plus reinvestment. */
  paid: number;
};

export type Player = {
  id: string;
  name: string;
  isBot: boolean;
  cash: number;
  hand: string[];
  holdings: Holding[];
  debt: number;
  dilution: number;
  exits: number;
  usedSlots: ActionSlot[];
  philosophies: Philosophies;
  milestones: MilestoneId[];
  milestonePoints: number;
  /** The build a computer player is aiming for. */
  botPlan?: Required<Philosophies>;
};

export type OperateProgress = {
  driversPlayed: number;
  /** Growth markers placed on each company during this action. */
  reinvested: Record<string, number>;
  skillsUsed: string[];
};

export type TurnStage =
  | { kind: 'choose' }
  | { kind: 'researchKeep'; cards: string[] }
  | { kind: 'operate'; progress: OperateProgress }
  | { kind: 'swap' }
  /** The main action is done: the player may claim a milestone, undo, or end the turn. */
  | { kind: 'confirm' };

export type Turn = {
  playerIndex: number;
  /** Actions already finished this year, by all players. */
  actionsDone: number;
  stage: TurnStage;
  /** The single extra action each other player gets after the end trigger. */
  final: boolean;
  /** A milestone marker has been placed this turn; one per turn at most. */
  claimed: boolean;
  /** Something has been done since the last checkpoint that can still be taken back. */
  canUndo: boolean;
  /**
   * Every player's score when this turn began, set by the turn's first move.
   * The screen compares it with the score now to show what the turn changed.
   */
  scoresBefore?: ScoreLine[];
};

export type Decision =
  | {
      kind: 'retain';
      playerIndex: number;
      cardId: string;
      skill: 'retainedEarnings' | 'buyback';
      amount: number;
    }
  | { kind: 'default'; playerIndex: number; shortfall: number }
  | { kind: 'philosophy'; playerIndex: number }
  | { kind: 'discard'; playerIndex: number; count: number };

export type Settlement = {
  step: number;
  retainAsked: string[];
  retainAccepted: string[];
  philosophyDone: number;
};

export type LogEntry = {
  year: number;
  playerIndex: number | null;
  text: string;
  kind: 'action' | 'settlement' | 'system';
};

export type ScoreLine = {
  playerIndex: number;
  cash: number;
  valuation: ValuationSide;
  companies: {
    cardId: string;
    cashFlow: number;
    multiple: number;
    value: number;
    atCost: boolean;
  }[];
  crossHoldings: number;
  debt: number;
  dilution: number;
  milestonePoints: number;
  total: number;
};

export type GameResult = { scores: ScoreLine[]; winners: number[] };

export type GameState = {
  rng: number;
  players: Player[];
  deck: string[];
  discard: string[];
  market: (string | null)[];
  multiples: Record<Industry, number>;
  macroDeck: MacroId[];
  macro: MacroId;
  year: number;
  startIndex: number;
  turn: Turn;
  phase: 'playing' | 'settlement' | 'finished';
  settlement: Settlement | null;
  decision: Decision | null;
  milestones: MilestoneId[];
  /** Player indexes in the order they claimed each milestone. */
  claims: Partial<Record<MilestoneId, number[]>>;
  trigger: number | null;
  finalQueue: number[];
  log: LogEntry[];
  result: GameResult | null;
  /**
   * The state to return to when the player to move takes their turn back,
   * serialized. It is the start of the turn, or the last moment the player
   * saw new cards. Never sent to players: it holds the whole hidden state.
   */
  checkpoint: string | null;
};

export type DriverTargets = {
  /** Company the card is played on. */
  target?: string;
  /** Second company, for synergy. */
  target2?: string;
  /** Industry, for rating cards. */
  industry?: Industry;
};

export type Action =
  | { type: 'research'; source: 'market'; marketIndex: number }
  | { type: 'research'; source: 'deck' }
  | { type: 'researchKeep'; discard: string }
  | {
      type: 'acquire';
      cardId: string;
      illiquidity?: boolean;
      firstMover?: boolean;
    }
  | { type: 'skipSwap' }
  | { type: 'operate' }
  | ({ type: 'playDriver'; cardId: string } & DriverTargets)
  | { type: 'reinvest'; cardId: string }
  | { type: 'useSkill'; cardId: string }
  | { type: 'endOperate' }
  | { type: 'finance'; raise: 'debt' | 'equity' | null; repay: number }
  | {
      type: 'exit';
      cardId: string;
      mode: 'sell' | 'liquidate';
      controlPremium?: boolean;
    }
  | { type: 'pass'; slot: ActionSlot }
  | { type: 'claim'; milestone: MilestoneId }
  | { type: 'endTurn' }
  | { type: 'undo' }
  | { type: 'decideRetain'; accept: boolean }
  | { type: 'decideDefault'; cardId: string }
  | { type: 'decidePhilosophy'; tile: PhilosophyTile; side: PhilosophySide }
  | { type: 'decideDiscard'; cardIds: string[] };

/** What one player is allowed to see of another player. */
export type PlayerView = Omit<Player, 'botPlan'> & { handCount: number };

export type GameView = Omit<
  GameState,
  'rng' | 'deck' | 'discard' | 'macroDeck' | 'players' | 'checkpoint'
> & {
  players: PlayerView[];
  deckCount: number;
  discardCount: number;
  /** Index of the viewing player, or null for a spectator. */
  you: number | null;
};

/** The fields the rule queries need; both Player and PlayerView fit. */
export type Seat = Omit<Player, 'botPlan'>;

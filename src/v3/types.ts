import type { SkillId } from '#src/v3/data/companies';
import type { DriverType } from '#src/v3/data/drivers';
import type { MacroId } from '#src/v3/data/macros';
import type { MilestoneId } from '#src/v3/data/milestones';
import type { SideId, TileId } from '#src/v3/data/tiles';

export type { DriverType, MacroId, MilestoneId, SideId, SkillId, TileId };

/** Tech, pharma (H), consumer, industrial, finance, resources. */
export type Industry = 'T' | 'H' | 'C' | 'I' | 'F' | 'R';
/** Startup, growth, mature, decline. */
export type Stage = 'S' | 'G' | 'M' | 'D';
export type Element =
  | 'ore'
  | 'energy'
  | 'parts'
  | 'equip'
  | 'compute'
  | 'data'
  | 'capital'
  | 'cover'
  | 'rnd';
export type AcquireEffect =
  | 'cash'
  | 'draw'
  | 'grow'
  | 'hype'
  | 'market'
  | 'lender'
  | 'synergy'
  | 'dividend';
export type ActionSlot = 'research' | 'acquire' | 'operate' | 'finance' | 'exit';
/** -1 low rates, 0 normal, 1 high rates. */
export type RateRegime = -1 | 0 | 1;

export type CompanyCard = {
  kind: 'company';
  id: string;
  name: string;
  industry: Industry;
  /** The stage printed on the card. A holding's current stage can be later. */
  stage: Stage;
  cashFlow: number;
  risk: number;
  /** Cells before the upgrade line; startups have a second group after it. */
  steps1: number;
  steps2: number;
  /** Cash flow added once the growth marker sits on cell n. Empty for mature and decline cards. */
  gains: number[];
  reinvest: number;
  priceBase: number;
  liquidation: number;
  acquire: AcquireEffect;
  needs: Element[];
  provides: Element[];
  skill: SkillId;
  skillName: string;
  skillEnglish: string;
  skillType: 'hold' | 'active' | 'exit';
  skillText: string;
  unicorn: boolean;
};

export type DriverSpec = {
  type: DriverType;
  name: string;
  english: string;
  cost: number;
  copies: number;
  text: string;
};

/** The two kinds of research report, named after what their opener claims. */
export type ReportDirection = 'short' | 'long';

export type DriverCard = {
  kind: 'driver';
  id: string;
  type: DriverType;
  /** The industry a research report is about; other driver cards have none. */
  industry?: Industry;
};
export type Card = CompanyCard | DriverCard;

export type MacroSpec = {
  id: MacroId;
  name: string;
  english: string;
  /** Risk appetite this year: 1 chased, -1 risk-off, 0 normal. */
  appetite: number;
  /** Cells each industry multiple moves when the card is flipped. */
  now: Partial<Record<Industry | 'all', number>>;
  /** Cells each industry baseline moves for good. */
  base: Partial<Record<Industry, number>>;
  lowersMultiples: boolean;
  textNow: string;
  textLasting: string;
};

export type TileSpec = {
  id: TileId;
  name: string;
  sides: {
    id: SideId;
    name: string;
    english: string;
    gain: string;
    cost: string;
  }[];
};

export type MilestoneSpec = { id: MilestoneId; name: string; text: string };

/** An order one of your companies places with another player's supplier. */
export type Order = { supplier: number; cardId: string };

/** A company a player owns, with the markers that sit on its card. */
export type Holding = {
  cardId: string;
  /** Cells walked on the growth track. */
  growth: number;
  /** Cells walked this year, by any means; two at most. */
  stepsThisYear: number;
  /** All efficiency markers, +2 cash flow each. */
  efficiency: number;
  /** How many came from the consumer trait; two at most. */
  brandMarkers: number;
  impairment: number;
  /** Net risk change from driver cards and skills. */
  riskMod: number;
  moat: boolean;
  restructured: boolean;
  /** Bought this year. */
  isNew: boolean;
  /** Cash spent on it this year, less equity raised on it; its score if the game ends this year. */
  paid: number;
  /** What the buyer actually paid for it. */
  pricePaid: number;
  /** Bought in a sale inquiry: the seller's ask, the most `pricePaid` ever counts for. */
  ask?: number;
  /** Bought in a hostile takeover: the lowest offer possible, the most `pricePaid` ever counts for. */
  lowestOffer?: number;
  /** Fiscal settlements it has been through in this owner's hands. */
  age: number;
  debt: number;
  /** A dilution marker from issuing equity. */
  diluted: boolean;
  /**
   * Dilution markers from a poison pill, three at most. While any lies here nobody can
   * take the company over and its owner can only liquidate it.
   */
  pillMarkers: number;
  patents: number;
  /** Its next reinvestment at this year's settlement is free. */
  freeReinvest: boolean;
  /** Reinvestment payments made on it at this year's settlement. */
  reinvestments: number;
  skillUsedThisYear: boolean;
  /** A once-per-game skill has been spent. */
  onceUsed: boolean;
  /** Securitized: its liquidation value is now 0. */
  liquidationSpent: boolean;
  /** Needs this company buys from other players' suppliers. */
  orders: Partial<Record<Element, Order>>;
};

export type Player = {
  id: string;
  name: string;
  isBot: boolean;
  cash: number;
  /** Debt repayments the cash on hand could not cover; due at the next settlement. */
  owed: number;
  hand: string[];
  holdings: Holding[];
  exits: number;
  /** Bankruptcy reorganizations so far; each costs points at the end. */
  reorgs: number;
  usedSlots: ActionSlot[];
  /** Really did an operate or acquire action this year; a pass on that slot does not count. */
  operatedThisYear: boolean;
  acquiredThisYear: boolean;
  issuedEquityThisYear: boolean;
  /** The three philosophy tiles dealt at setup, and the sides flipped so far. */
  tiles: TileId[];
  sides: SideId[];
  milestones: MilestoneId[];
};

/** The fields the rule queries need of one player. */
export type Seat = Pick<
  Player,
  | 'cash'
  | 'holdings'
  | 'exits'
  | 'reorgs'
  | 'usedSlots'
  | 'operatedThisYear'
  | 'acquiredThisYear'
  | 'issuedEquityThisYear'
  | 'sides'
  | 'milestones'
  | 'owed'
>;

/** Money a player has put on a research report. */
export type Stake = { playerIndex: number; amount: number };

/** A research report lying face down beside the multiple track until it is revealed. */
export type Report = {
  opener: number;
  /** The face-down card: any card at all, whatever is claimed. */
  cardId: string;
  /** What the opener says it is. */
  industry: Industry;
  direction: ReportDirection;
  /** The opener's first, then the followers' in the order they answered. */
  stakes: Stake[];
  /** Cells all this money calls for. */
  cells: number;
  /** Cells the multiple really moved, which a fake walks back. */
  moved: number;
};

/** The public table state the rule queries read. */
export type Table = {
  players: Seat[];
  multiples: Record<Industry, number>;
  bases: Record<Industry, number>;
  rate: RateRegime;
  macro: MacroId;
  /** Lasting macro effects. */
  taxCredit: boolean;
  regulation: boolean;
  year: number;
  /** Index of the player who triggered the end, if any. */
  trigger: number | null;
};

export type ScoreLine = {
  playerIndex: number;
  cash: number;
  owed: number;
  marketPricing: boolean;
  companies: {
    cardId: string;
    cashFlow: number;
    multiple: number;
    value: number;
    atCost: boolean;
    bonus: number;
  }[];
  debt: number;
  milestonePoints: number;
  /** What the player's bankruptcy reorganizations take off, 0 or more. */
  reorgPenalty: number;
  total: number;
};

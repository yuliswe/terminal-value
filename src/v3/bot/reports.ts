import { hostileFloor } from '#src/v3/acquire';
import { cashRate, RATES, yearsLeft } from '#src/v3/bot/cash';
import { reserveOf } from '#src/v3/bot/reserve';
import { handValues } from '#src/v3/bot/value';
import {
  cardOf,
  companyOf,
  driverIn,
  isCompany,
  isReportType,
  reportCardId,
} from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { isLocked } from '#src/v3/exit';
import type { Action } from '#src/v3/game';
import { pooled } from '#src/v3/reports';
import {
  hasRoom,
  hasSide,
  INDUSTRIES,
  mayAcquire,
  mayIssueEquity,
  purchasePrice,
  saleBase,
  stageOf,
} from '#src/v3/rules';
import type { Decision, GameState } from '#src/v3/state';
import type { Industry, Player, ReportDirection } from '#src/v3/types';

/** How likely a report is taken to be real before anything else is known, by player count. */
const BELIEF: Record<number, number> = { 2: 0.5, 3: 0.35, 4: 0.3 };
/** Each earlier follower makes it a little likelier, a visible motive to bluff less likely. */
const BELIEF_FOLLOWER = 0.06;
const BELIEF_MOTIVE = 0.12;
/** How likely a player not asked yet is taken to follow. */
const LATER_FOLLOWS = 0.4;
/** What following has to be worth at least, and the cash kept back when putting money down. */
const FOLLOW_WORTH = 1.5;
const FOLLOW_KEEP = 10;
const OPEN_KEEP = 6;
/** A cell worth more than this to the opener is a visible reason to bluff. */
const MOTIVE = 4;
/** How far a bluff's expected value is trusted, and how much bluffs vary from turn to turn. */
const BLUFF_TRUST = 0.9;
const BLUFF_SPREAD = 4;

type Claim = { industry: Industry; direction: ReportDirection };

/** A player as somebody sees them: their own hand, or nothing of another player's. */
type Seen = { index: number; hand: string[]; discs: number };

function seenBy(state: GameState, viewer: number, index: number, spent = 0): Seen {
  const player = state.players[index];
  return {
    index,
    hand: index === viewer ? player.hand : [],
    discs: P.NACT - player.usedSlots.length - spent,
  };
}

/** What a cell down saves on the best company or hostile takeover in reach this year. */
function cheaperPurchase(state: GameState, seen: Seen, industry: Industry): number {
  const player = state.players[seen.index];
  if (seen.discs < 1 || player.usedSlots.includes('acquire') || !hasRoom(player)) return 0;
  const inReach = seen.hand
    .filter(isCompany)
    .map(companyOf)
    .filter(
      card =>
        card.industry === industry &&
        mayAcquire(state, player, card) &&
        purchasePrice(state, player, card) <= player.cash
    )
    .map(card => card.priceBase);
  return P.MSTEP * Math.max(0, ...inReach, ...raidBases(state, seen, industry));
}

/** The sale bases of the companies a 恶意收购 in hand could reach once the multiple is a cell lower. */
function raidBases(state: GameState, seen: Seen, industry: Industry): number[] {
  const player = state.players[seen.index];
  if (!driverIn(seen.hand, 'raid') || hasSide(player, 'MOM')) return [];
  if (state.multiples[industry] - P.MSTEP >= state.bases[industry]) return [];
  return state.players.flatMap((owner, index) =>
    index === seen.index
      ? []
      : owner.holdings
          .filter(
            holding =>
              companyOf(holding.cardId).industry === industry &&
              ['M', 'D'].includes(stageOf(holding)) &&
              holding.age >= 1 &&
              holding.pillMarkers === 0 &&
              mayAcquire(state, player, companyOf(holding.cardId)) &&
              hostileFloor(state, owner, holding) <= player.cash
          )
          .map(holding => saleBase(owner, holding))
  );
}

/** What a cell up adds to the best sale or share issue in reach this year. */
function richerSale(state: GameState, seen: Seen, industry: Industry): number {
  const player = state.players[seen.index];
  if (seen.discs < 1) return 0;
  const own = player.holdings.filter(
    holding => companyOf(holding.cardId).industry === industry
  );
  const mayExit = !player.usedSlots.includes('exit') && !hasSide(player, 'LONG');
  const sales = own
    .filter(holding => mayExit && holding.pillMarkers === 0 && !isLocked(player, holding))
    .map(holding => P.MSTEP * saleBase(player, holding));
  const gap = state.multiples[industry] - state.bases[industry];
  // Crossing the baseline, from below or to above, adds one sale base to an issue.
  const crosses = gap === 0 || gap === -P.MSTEP;
  const issues = own
    .filter(
      holding =>
        crosses && !player.usedSlots.includes('finance') && mayIssueEquity(player, holding)
    )
    .map(holding => saleBase(player, holding));
  return Math.max(0, ...sales, ...issues);
}

/** What one cell in the report's direction is worth to the player this year. */
function cellGain(state: GameState, seen: Seen, { industry, direction }: Claim): number {
  if (direction === 'long') return 0.4 * richerSale(state, seen, industry);
  const own = state.players[seen.index].holdings.filter(
    holding => companyOf(holding.cardId).industry === industry
  ).length;
  return 0.6 * cheaperPurchase(state, seen, industry) - 2 * own;
}

/**
 * What putting a stake down is worth: the money comes back, with what it wins, only at the
 * settlement, when cash is worth less than now, and nothing at all after the last turn.
 */
function stakeWorth(state: GameState, index: number, stake: number, won: number): number {
  const later = RATES[Math.max(0, yearsLeft(state) - 1)];
  return (stake + won) * later - stake * cashRate(state, index);
}

/** Cells left before the end of the track the report moves towards. */
function cellsLeft(state: GameState, { industry, direction }: Claim): number {
  const multiple = state.multiples[industry];
  return (direction === 'short' ? multiple - P.MMIN : P.MMAX - multiple) / P.MSTEP;
}

/** Everybody knows this one cannot be real: revealed before, as all of them may be, or in the market. */
function openlyFake(state: GameState, claim: Claim): boolean {
  return (
    state.settledReports.length >= P.REPORTS ||
    [...state.settledReports, ...state.driverMarket].includes(
      reportCardId(claim.industry, claim.direction)
    )
  );
}

/** What is on the table when a player is asked whether to follow. */
type Asked = {
  claim: Claim;
  /** Everything on the report so far, and how many players put it there. */
  pool: number;
  heads: number;
  /** Players still to be asked afterwards. */
  later: number;
  motive: boolean;
};

function beliefIn(state: GameState, seen: Seen, asked: Asked): number {
  const { claim, heads, motive } = asked;
  const holdsIt = seen.hand.includes(reportCardId(claim.industry, claim.direction));
  if (holdsIt || openlyFake(state, claim)) return 0;
  const belief =
    BELIEF[state.players.length] +
    BELIEF_FOLLOWER * (heads - 1) -
    (motive ? BELIEF_MOTIVE : 0);
  return Math.max(0.02, Math.min(0.98, belief));
}

/** The stake that promises most, or null when following is not worth it. */
function bestFollow(state: GameState, seen: Seen, asked: Asked): number | null {
  const { claim, pool, heads, later } = asked;
  const belief = beliefIn(state, seen, asked);
  const { cash } = state.players[seen.index];
  const room = cash - reserveOf(state, seen.index) - FOLLOW_KEEP;
  const gain = cellGain(state, seen, claim);
  const expected = heads + 1 + later * LATER_FOLLOWS;
  const before = Math.floor(pool / P.CELL_CASH);
  let top: { stake: number; value: number } | null = null;
  for (const stake of P.STAKES) {
    if (stake > room) break;
    const cells = Math.min(
      cellsLeft(state, claim),
      Math.floor((pool + stake) / P.CELL_CASH) - before
    );
    const won =
      belief * stake * (expected - 1) - (1 - belief) * stake * P.FOL_LOSE;
    const value =
      stakeWorth(state, seen.index, stake, won) +
      cells * gain * cashRate(state, seen.index) -
      FOLLOW_WORTH;
    if (value > (top?.value ?? 0)) top = { stake, value };
  }
  return top?.stake ?? null;
}

/** Whether everybody can see that the opener gains from the move; hands are not seen. */
function visibleMotive(state: GameState, opener: number, claim: Claim, spent = 0): boolean {
  const seen = { ...seenBy(state, opener, opener, spent), hand: [] };
  return cellGain(state, seen, claim) > MOTIVE;
}

/** What a computer player puts on the report it is asked about; the card itself is not looked at. */
export function followAmount(
  state: GameState,
  { playerIndex, reportIndex, queue }: Extract<Decision, { kind: 'follow' }>
): number | null {
  const report = state.reports[reportIndex];
  const claim = { industry: report.industry, direction: report.direction };
  return bestFollow(state, seenBy(state, playerIndex, playerIndex), {
    claim,
    pool: pooled(report),
    heads: report.stakes.length,
    later: queue.length,
    motive: visibleMotive(state, report.opener, claim),
  });
}

/** What the others are expected to put on a report, going by what the opener can see of them. */
function expectedFollowers(
  state: GameState,
  opener: number,
  claim: Claim,
  stake: number
): { money: number; heads: number; cells: number } {
  const count = state.players.length;
  const motive = visibleMotive(state, opener, claim, 1);
  let pool = stake;
  let heads = 1;
  for (let offset = 1; offset < count; offset++) {
    const seen = seenBy(state, opener, (opener + offset) % count);
    const later = count - 1 - offset;
    const amount = bestFollow(state, seen, { claim, pool, heads, later, motive });
    if (amount === null) continue;
    pool += amount;
    heads += 1;
  }
  const cells = Math.min(cellsLeft(state, claim), Math.floor(pool / P.CELL_CASH));
  return { money: pool - stake, heads, cells };
}

/** A number from 0 to 1 that depends only on what the player can see. */
function whim(state: GameState, index: number, claim: Claim): number {
  const { cash, hand } = state.players[index];
  const { year, turnNumber } = state;
  const { industry, direction } = claim;
  const text = [year, turnNumber, index, cash, ...hand, industry, direction].join();
  let hash = 2166136261;
  for (const letter of text) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  return ((hash ^ (hash >>> 15)) >>> 0) / 4294967296;
}

export type Opening = {
  action: Extract<Action, { kind: 'openReport' }>;
  /** Cash it is expected to bring, with what the moved multiple is worth to the player. */
  value: number;
  /** The moved multiple makes something the player means to do this year cheaper or richer. */
  helps: boolean;
};

/** The card given up most easily: never a report, nor a company the claim is about. */
function spareCard(state: GameState, index: number, { industry }: Claim): string | null {
  const values = handValues(state, index);
  let top: { cardId: string; value: number } | null = null;
  for (const [at, cardId] of state.players[index].hand.entries()) {
    const card = cardOf(cardId);
    const wanted =
      card.kind === 'company' ? card.industry === industry : isReportType(card.type);
    if (!wanted && (!top || values[at] < top.value)) top = { cardId, value: values[at] };
  }
  return top?.cardId ?? null;
}

function openingFor(
  state: GameState,
  index: number,
  claim: Claim,
  stake: number
): Opening | null {
  const real = reportCardId(claim.industry, claim.direction);
  const holdsIt = state.players[index].hand.includes(real);
  const cardId = holdsIt ? real : spareCard(state, index, claim);
  if (cardId === null || cellsLeft(state, claim) === 0) return null;
  const { money, heads, cells } = expectedFollowers(state, index, claim, stake);
  const gain = cellGain(state, seenBy(state, index, index, 1), claim);
  const moved = cells * gain;
  const lost = stake * (state.players.length === 2 ? P.OPEN_LOSE2 : P.OPEN_LOSE);
  const won = holdsIt ? stake * (heads - 1 + P.OPEN_BONUS) : money * P.FOL_LOSE - lost;
  const worth =
    stakeWorth(state, index, stake, won) + moved * cashRate(state, index);
  const value = holdsIt
    ? worth
    : worth * BLUFF_TRUST + (whim(state, index, claim) - 0.5) * BLUFF_SPREAD;
  return {
    action: { kind: 'openReport', cardId, ...claim, stake },
    value,
    helps: moved > 0,
  };
}

function openStake(state: GameState, player: Player, index: number): number | undefined {
  const spare = player.cash - reserveOf(state, index) - OPEN_KEEP;
  return P.STAKES.findLast(stake => stake <= spare);
}

/** The report most worth opening now, real or not, or null when none can be. */
export function reportToOpen(state: GameState, index: number): Opening | null {
  const player = state.players[index];
  if (yearsLeft(state) <= 1 || player.usedSlots.includes('research')) return null;
  const stake = openStake(state, player, index);
  if (stake === undefined) return null;
  const free = (['short', 'long'] as const).filter(
    direction => !state.reports.some(report => report.direction === direction)
  );
  let top: Opening | null = null;
  for (const direction of free)
    for (const industry of INDUSTRIES) {
      const opening = openingFor(state, index, { industry, direction }, stake);
      if (opening && opening.value > (top?.value ?? 0)) top = opening;
    }
  return top;
}

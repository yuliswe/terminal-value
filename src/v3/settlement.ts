import { companyOf, isCompany, macroOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { TILES } from '#src/v3/data/tiles';
import { drawCompany, drawDriver } from '#src/v3/decks';
import { holdingOf, nameOf, note, pay } from '#src/v3/effects';
import { dividendOf } from '#src/v3/income';
import { growStep, stepBlock } from '#src/v3/growth';
import { liquidateHolding } from '#src/v3/leaving';
import { flipMacro, moveMultiple } from '#src/v3/macro';
import { revealReports } from '#src/v3/reports';
import {
  cashFlowOf,
  hasSide,
  hasSkill,
  INDUSTRIES,
  interestDue,
  orderFee,
  reinvestCost,
  scoreOf,
  skillHolder,
  stageOf,
  yearIncome,
} from '#src/v3/rules';
import { decisionOf, newTurn } from '#src/v3/state';
import type { GameState, Settlement } from '#src/v3/state';
import type { Holding, Player, SideId, Table, TileId } from '#src/v3/types';

const LAST_STEP = 9;
const TILE_YEARS = [1, 3, 5];

function progress(state: Pick<GameState, 'settlement'>): Settlement {
  if (!state.settlement) throw new Error('No settlement is running');
  return state.settlement;
}

function say(state: GameState, playerIndex: number | null, text: string): void {
  note(state, playerIndex, text, 'settlement');
}

/** Step 1: every order pays the supplier's owner; doubled fees beyond that go to the bank. */
function outsourcingFees(state: GameState, playerIndex: number): void {
  const player = state.players[playerIndex];
  const doubled = state.macro === 'supply' ? 2 : 1;
  const fee = orderFee(state, player);
  let total = 0;
  for (const holding of player.holdings)
    for (const order of Object.values(holding.orders)) {
      player.cash -= fee;
      total += fee;
      state.players[order.supplier].cash += P.OUT_FEE * doubled;
    }
  if (total) say(state, playerIndex, `付外购费 ${total}`);
}

/** Step 2, free cash flow: every company pays out, or is paid for. */
function collectCashFlow(state: GameState, playerIndex: number): void {
  const player = state.players[playerIndex];
  const { incomes } = progress(state);
  let total = 0;
  for (const holding of player.holdings) {
    const income = yearIncome(state, playerIndex, holding);
    incomes[holding.cardId] = income;
    total += income;
  }
  if (hasSide(player, 'PAS') && !player.operatedThisYear) total += P.PAS_CASH;
  // 浮存金 is one of those incomes, but has a line of its own.
  const float = skillHolder(player, 'float') ? P.FLOAT_CASH : 0;
  const dividend = dividendOf(player);
  player.cash += total + dividend;
  const flow = total - float;
  say(state, playerIndex, `自由现金流 ${flow >= 0 ? '+' : ''}${flow}`);
  if (dividend) say(state, playerIndex, `分红 +${dividend}`);
  if (float) say(state, playerIndex, `浮存金 +${float}`);
}

function appetiteOf(state: Pick<GameState, 'macro'>): number {
  return macroOf(state.macro).appetite;
}

/** Whether the company may take a reinvestment payment at this settlement. */
export function mayReinvest(
  state: Pick<GameState, 'macro'>,
  player: Player,
  holding: Holding
): boolean {
  const appetite = appetiteOf(state);
  if (stepBlock(player, holding) !== null) return false;
  if (stageOf(holding) === 'S' && appetite < 0) return false;
  // 烧钱扩张 pays twice in a year of normal appetite.
  const twice = hasSkill(player, holding, 'burn') && appetite === 0;
  return holding.reinvestments < (twice ? 2 : 1);
}

export type ReinvestChoice = {
  cardId: string;
  /** Spend this year's 复利派 discount on this payment. */
  compound?: boolean;
  /** Spend this year's 技术外溢 discount on this payment. */
  spill?: boolean;
};

/** What the payment costs with the once-a-year discounts the player wants to use. */
export function reinvestPrice(
  state: Table & { players: Player[] } & Pick<GameState, 'settlement'>,
  playerIndex: number,
  choice: ReinvestChoice
): number {
  const player = state.players[playerIndex];
  const holding = holdingOf(player, choice.cardId);
  const { compoundUsed, spillUsed } = progress(state);
  const cost = reinvestCost(state, player, holding);
  if (cost === 0) return 0;
  let cut = 0;
  if (choice.compound) {
    if (!hasSide(player, 'CMP') || compoundUsed.includes(playerIndex))
      throw new Error('No compounding discount left this year');
    cut += P.CMP_DISC;
  }
  if (choice.spill) {
    const stage = stageOf(holding);
    const young = stage === 'S' || stage === 'G';
    if (!skillHolder(player, 'spill') || spillUsed.includes(playerIndex) || !young)
      throw new Error('No spillover discount for that payment');
    cut += 4;
  }
  return Math.max(1, cost - cut);
}

/** Step 3: one reinvestment payment. The player makes as many as they like, then finishes. */
export function reinvest(state: GameState, choice: ReinvestChoice): void {
  const { playerIndex } = decisionOf(state, 'reinvest');
  const player = state.players[playerIndex];
  const holding = holdingOf(player, choice.cardId);
  if (!mayReinvest(state, player, holding))
    throw new Error(`${nameOf(choice.cardId)} cannot be reinvested in now`);
  const price = reinvestPrice(state, playerIndex, choice);
  if (price > player.cash) throw new Error('Not enough cash');
  const settlement = progress(state);
  if (choice.compound && price > 0) settlement.compoundUsed.push(playerIndex);
  if (choice.spill && price > 0) settlement.spillUsed.push(playerIndex);
  const startup = stageOf(holding) === 'S';
  pay(player, price);
  holding.reinvestments += 1;
  holding.freeReinvest = false;
  say(state, playerIndex, `给${nameOf(choice.cardId)}付再投资 ${price}`);
  growStep(state, playerIndex, holding);
  // Chased: a startup's second cell comes free whenever it can be walked.
  if (startup && appetiteOf(state) > 0 && stepBlock(player, holding) === null)
    growStep(state, playerIndex, holding);
}

/** 精益: a company that got no reinvestment this year hands back what it cost in step 2. */
function leanRefund(state: GameState, playerIndex: number): void {
  const player = state.players[playerIndex];
  const { incomes } = progress(state);
  for (const holding of player.holdings) {
    const income = incomes[holding.cardId] ?? 0;
    if (!hasSkill(player, holding, 'lean')) continue;
    if (holding.reinvestments === 0 && income < 0) player.cash -= income;
  }
}

export function finishReinvest(state: GameState): void {
  const { playerIndex } = decisionOf(state, 'reinvest');
  state.pending.shift();
  leanRefund(state, playerIndex);
}

function askReinvest(state: GameState, playerIndex: number): void {
  const player = state.players[playerIndex];
  const open = player.holdings.some(holding =>
    mayReinvest(state, player, holding)
  );
  if (open) state.pending.push({ kind: 'reinvest', playerIndex });
  else leanRefund(state, playerIndex);
}

/** Step 4: interest on every debt marker, and whatever is owed from exits this year. */
function payInterest(state: GameState, playerIndex: number): void {
  const player = state.players[playerIndex];
  const due = interestDue(state, player) + player.owed;
  player.cash -= due;
  player.owed = 0;
  if (due) say(state, playerIndex, `付利息和欠款 ${due}`);
}

/** Step 5: a player who could not pay liquidates companies until the balance is square. */
function checkDefault(state: GameState, playerIndex: number): void {
  const player = state.players[playerIndex];
  if (player.cash >= 0) return;
  if (player.holdings.length > 0) {
    state.pending.push({ kind: 'default', playerIndex });
    return;
  }
  player.cash = 0;
}

/** A forced liquidation: no exit marker, no 残值, no purchase afterwards. */
export function forcedLiquidation(state: GameState, cardId: string): void {
  const { playerIndex } = decisionOf(state, 'default');
  const player = state.players[playerIndex];
  liquidateHolding(state, playerIndex, cardId);
  if (player.cash < 0 && player.holdings.length > 0) return;
  if (player.cash < 0) player.cash = 0;
  state.pending.shift();
}

function declines(player: Player, holding: Holding): boolean {
  if (stageOf(holding) !== 'D' || holding.restructured) return false;
  const cashFlow = cashFlowOf(player, holding);
  // 长尾需求: a marker that would take it below 4 is not placed.
  if (hasSkill(player, holding, 'longtail')) return cashFlow - 2 >= 4;
  return cashFlow > 0;
}

/** Step 6: decline, patents and brand. Each company has now been through one more settlement. */
function ageCompanies(state: GameState, playerIndex: number): void {
  const player = state.players[playerIndex];
  for (const holding of player.holdings) {
    const { industry } = companyOf(holding.cardId);
    if (declines(player, holding)) {
      holding.impairment += 1;
      if (hasSkill(player, holding, 'harvest')) player.cash += 4;
    }
    const research = player.holdings.some(
      other =>
        other !== holding && companyOf(other.cardId).provides.includes('rnd')
    );
    if (industry === 'H' && stageOf(holding) === 'M' && !research)
      holding.patents = Math.max(0, holding.patents - 1);
    holding.age += 1;
    const brandDue = holding.age % 3 === 0 && holding.brandMarkers < P.BRAND_MAX;
    if (industry === 'C' && brandDue) {
      holding.brandMarkers += 1;
      holding.efficiency += 1;
    }
  }
}

/** Step 7, mean reversion: every multiple moves one cell towards its baseline. */
function revertMultiples(state: GameState): void {
  for (const industry of INDUSTRIES) {
    const gap = state.bases[industry] - state.multiples[industry];
    state.multiples[industry] += Math.sign(gap) * Math.min(P.MSTEP, Math.abs(gap));
  }
}

function sidesOf(tile: TileId): SideId[] {
  const spec = TILES.find(candidate => candidate.id === tile);
  return spec ? spec.sides.map(side => side.id) : [];
}

/** The tiles a player has not committed yet. */
export function openTiles(player: Player): TileId[] {
  return player.tiles.filter(
    tile => !sidesOf(tile).some(side => player.sides.includes(side))
  );
}

function askTile(state: GameState, playerIndex: number): void {
  if (!TILE_YEARS.includes(state.year)) return;
  if (openTiles(state.players[playerIndex]).length > 0)
    state.pending.push({ kind: 'tile', playerIndex });
}

/** Company cards in hand that this player can never buy again are discarded at once. */
function discardBannedCards(state: GameState, player: Player): void {
  const banned = (cardId: string): boolean => {
    if (!isCompany(cardId)) return false;
    const { stage } = companyOf(cardId);
    return (
      (stage === 'D' && hasSide(player, 'G')) ||
      (stage === 'S' && hasSide(player, 'V'))
    );
  };
  state.companyDiscard.push(...player.hand.filter(banned));
  player.hand = player.hand.filter(cardId => !banned(cardId));
}

/** Step 8: commit one philosophy tile to one of its two sides, for good. */
export function flipTile(state: GameState, tile: TileId, side: SideId): void {
  const { playerIndex } = decisionOf(state, 'tile');
  const player = state.players[playerIndex];
  if (!openTiles(player).includes(tile))
    throw new Error('That tile is not yours to commit');
  if (!sidesOf(tile).includes(side)) throw new Error('No such side on that tile');
  player.sides.push(side);
  const name = TILES.find(spec => spec.id === tile)?.sides.find(
    candidate => candidate.id === side
  )?.name;
  say(state, playerIndex, `翻定理念「${name ?? side}」`);
  discardBannedCards(state, player);
  state.pending.shift();
}

export function handLimit(player: Player): number {
  return P.HAND - (hasSide(player, 'DVD') ? 2 : 0);
}

function askDiscard(state: GameState, playerIndex: number): void {
  const player = state.players[playerIndex];
  const count = player.hand.length - handLimit(player);
  if (count > 0) state.pending.push({ kind: 'discard', playerIndex, count });
}

/** Step 9: discard down to the hand limit. */
export function discardCards(state: GameState, cardIds: string[]): void {
  const { playerIndex, count } = decisionOf(state, 'discard');
  const player = state.players[playerIndex];
  const chosen = new Set(cardIds);
  const known = cardIds.every(id => player.hand.includes(id));
  if (cardIds.length !== count || chosen.size !== count || !known)
    throw new Error(`Discard exactly ${count} cards from your hand`);
  player.hand = player.hand.filter(id => !chosen.has(id));
  for (const cardId of cardIds)
    (isCompany(cardId) ? state.companyDiscard : state.driverDiscard).push(cardId);
  state.pending.shift();
}

/** One section without its leftmost cards; what is left moves up and new cards fill the end. */
function rotated(
  cards: (string | null)[],
  leaving: number,
  discard: string[],
  draw: () => string | null
): (string | null)[] {
  const lying = cards.filter((id): id is string => id !== null);
  discard.push(...lying.splice(0, leaving));
  const fresh = Array.from({ length: cards.length - lying.length }, draw);
  return [...lying, ...fresh];
}

/** Year end in the market. Companies and driver cards move on; flagships stay until bought. */
function rotateMarket(state: GameState): void {
  const companies = state.players.length === 2 ? P.ROT2 : P.ROT;
  // An experiment, off by default: the cards nobody wanted for longest weigh on their industry.
  const unwanted = state.market.filter((id): id is string => id !== null);
  for (const cardId of unwanted.slice(0, Math.min(P.ROT_DROP, companies)))
    moveMultiple(state, companyOf(cardId).industry, -1);
  state.market = rotated(state.market, companies, state.companyDiscard, () =>
    drawCompany(state)
  );
  state.driverMarket = rotated(state.driverMarket, P.ROT_DRV, state.driverDiscard, () =>
    drawDriver(state)
  );
}

function resetForNewYear(player: Player): void {
  player.usedSlots = [];
  player.operatedThisYear = false;
  player.acquiredThisYear = false;
  player.issuedEquityThisYear = false;
  for (const holding of player.holdings)
    Object.assign(holding, {
      isNew: false,
      skillUsedThisYear: false,
      stepsThisYear: 0,
      freeReinvest: false,
      reinvestments: 0,
    });
}

/** The player whose portfolio has reached the score line, the best one if several have. */
function atScoreLine(state: GameState): { name: string; total: number } | null {
  const [top] = state.players
    .map(({ name }, index) => ({ name, total: scoreOf(state, index).total }))
    .sort((a, b) => b.total - a.total);
  return top.total >= P.END_SCORE[state.players.length] ? top : null;
}

/** Why the game ends with this settlement, or null when another year follows. */
function endNote(state: GameState): string | null {
  if (state.year >= P.YEARS) return '第 10 年结束，开始算分';
  const top = atScoreLine(state);
  return top && `${top.name}的资产组合价值达到 ${top.total}，游戏结束`;
}

/** The tidying after step 9, then the end of the game or a new year with its macro card. */
function newYear(state: GameState): void {
  rotateMarket(state);
  state.players.forEach(resetForNewYear);
  state.startIndex = (state.startIndex + 1) % state.players.length;
  state.settlement = null;
  const over = endNote(state);
  if (over !== null) {
    state.phase = 'finished';
    note(state, null, over, 'system');
    return;
  }
  state.year += 1;
  const macro = flipMacro(state);
  note(state, null, `第 ${state.year} 年：${macroOf(macro).name}`, 'system');
  state.turnNumber = 0;
  state.phase = 'playing';
  state.turn = newTurn(state.startIndex);
}

const PLAYER_STEPS: Record<number, (state: GameState, index: number) => void> = {
  1: outsourcingFees,
  2: collectCashFlow,
  3: askReinvest,
  4: payInterest,
  5: checkDefault,
  6: ageCompanies,
  8: askTile,
  9: askDiscard,
};

/**
 * Runs the settlement until a player has to choose something or it is over. Each step is
 * done by every player in turn, from the start player, before the next step begins.
 */
export function runSettlement(state: GameState): void {
  const count = state.players.length;
  while (state.phase === 'settlement' && state.pending.length === 0) {
    const settlement = progress(state);
    if (settlement.step > LAST_STEP) {
      newYear(state);
      return;
    }
    if (settlement.offset >= count) {
      settlement.step += 1;
      settlement.offset = 0;
      continue;
    }
    if (settlement.step === 7 && settlement.offset === 0) revertMultiples(state);
    const playerIndex = (state.startIndex + settlement.offset) % count;
    settlement.offset += 1;
    PLAYER_STEPS[settlement.step]?.(state, playerIndex);
  }
}

export function beginSettlement(state: GameState): void {
  state.phase = 'settlement';
  state.turn = null;
  state.settlement = {
    step: 1,
    offset: 0,
    incomes: {},
    compoundUsed: [],
    spillUsed: [],
  };
  note(state, null, `第 ${state.year} 年财年结算`, 'system');
  revealReports(state);
  runSettlement(state);
}

import { cardOf, companyOf, driverSpecOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import {
  drawDrivers,
  holdingOf,
  nameOf,
  note,
  oweShortfall,
  pay,
} from '#src/v3/effects';
import { countExit } from '#src/v3/exit';
import { growStep, stepBlock } from '#src/v3/growth';
import { liquidateHolding } from '#src/v3/leaving';
import { moveMultiple } from '#src/v3/macro';
import {
  cashFlowOf,
  customersOf,
  dilutionMarkers,
  driverCost,
  efficiencyCost,
  hasSide,
  printedLiquidation,
  reinvestCost,
  riskOf,
  skillActive,
  stageOf,
} from '#src/v3/rules';
import type { GameState, Turn } from '#src/v3/state';
import { claimSlot } from '#src/v3/turn';
import type {
  DriverType,
  Holding,
  Industry,
  Player,
  Seat,
  Table,
} from '#src/v3/types';

function openOperate(state: GameState, playerIndex: number): Turn {
  const turn = claimSlot(state, playerIndex, 'operate');
  state.players[playerIndex].operatedThisYear = true;
  return turn;
}

function isYoung(holding: Holding): boolean {
  const stage = stageOf(holding);
  return stage === 'S' || stage === 'G';
}

function need(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

export type DriverPlay = {
  cardId: string;
  /** The company the card is played on, for the cards that name one. */
  target?: string;
  /** 协同效应: the company the target supplies. */
  customer?: string;
};

/** What each driver card does once its cost is paid. */
function driverEffect(
  state: GameState,
  playerIndex: number,
  type: DriverType,
  target: Holding | undefined,
  customer: Holding | undefined
): void {
  const player = state.players[playerIndex];
  const on = (): Holding => {
    if (!target) throw new Error('Choose a company for that card');
    return target;
  };
  switch (type) {
    case 'margin':
      need(!isYoung(on()), 'That card goes on a mature or declining company');
      on().efficiency += 1;
      break;
    case 'scale':
      need(isYoung(on()), 'That card goes on a startup or growth company');
      on().efficiency += 1;
      break;
    case 'wacc':
    case 'moat':
      need(riskOf(player, on()) > 0 || type === 'moat', 'Its risk is already 0');
      on().riskMod -= 1;
      if (type === 'moat') on().moat = true;
      break;
    case 'rnd':
      need(isYoung(on()), 'That card goes on a startup or growth company');
      on().freeReinvest = true;
      break;
    case 'syn':
      need(
        customer !== undefined && customersOf(player, on()).includes(customer),
        'Choose a company and another one of yours that it supplies'
      );
      on().efficiency += 1;
      if (customer) customer.efficiency += 1;
      break;
    case 'restr':
      need(stageOf(on()) === 'D', 'Only a declining company can restructure');
      on().impairment = 0;
      on().restructured = true;
      break;
    case 'norm':
      need(on().impairment > 0, 'No impairment marker to remove');
      on().impairment -= 1;
      break;
    case 'wc':
      player.cash += 2 * player.holdings.length;
      break;
    case 'div':
      need(!isYoung(on()), 'That card goes on a mature or declining company');
      player.cash += Math.max(cashFlowOf(player, on()), 0);
      break;
    case 'dd':
      drawDrivers(state, playerIndex, 2);
      break;
    default:
      throw new Error('That card is not played in an operate action');
  }
}

/** Plays a driver card as part of the operate action: two at most, three for 主动派. */
export function playDriver(
  state: GameState,
  playerIndex: number,
  play: DriverPlay
): void {
  const player = state.players[playerIndex];
  const card = cardOf(play.cardId);
  if (card.kind !== 'driver' || !player.hand.includes(play.cardId))
    throw new Error('That driver card is not in your hand');
  const spec = driverSpecOf(card.type);
  const cost = driverCost(player, spec.cost);
  const target = play.target ? holdingOf(player, play.target) : undefined;
  const customer = play.customer ? holdingOf(player, play.customer) : undefined;
  const limit = 2 + (hasSide(player, 'ACT') ? 1 : 0);
  const turn = openOperate(state, playerIndex);
  if (turn.driversPlayed >= limit)
    throw new Error(`At most ${limit} driver cards an operate action`);
  pay(player, cost, target);
  driverEffect(state, playerIndex, card.type, target, customer);
  player.hand = player.hand.filter(id => id !== play.cardId);
  state.driverDiscard.push(play.cardId);
  turn.driversPlayed += 1;
  const where = target ? `，用在${nameOf(target.cardId)}上` : '';
  note(state, playerIndex, `打出「${spec.name}」${where}`);
}

export type SkillUse = {
  cardId: string;
  /** 管理层更换, 回购: the company it is used on. */
  target?: string;
  /** 分析师覆盖: which industry, and whether its multiple goes up or down. */
  industry?: Industry;
  up?: boolean;
  /** 回购: remove a marker of the poison pill side rather than the dilution side. */
  pillSide?: boolean;
};

function buyback(player: Player, target: Holding, pillSide: boolean): void {
  need(dilutionMarkers(target) > 0, 'No dilution marker on that company');
  const removePill = target.pillMarkers > 0 && (pillSide || !target.diluted);
  if (removePill) target.pillMarkers -= 1;
  else target.diluted = false;
  pay(player, P.BUYBACK, target);
}

function skillEffect(
  state: GameState,
  playerIndex: number,
  holding: Holding,
  use: SkillUse
): void {
  const player = state.players[playerIndex];
  const card = companyOf(holding.cardId);
  const target = use.target ? holdingOf(player, use.target) : undefined;
  switch (card.skill) {
    case 'analyst':
      need(use.industry !== undefined, 'Choose an industry');
      if (use.industry) moveMultiple(state, use.industry, use.up === false ? -1 : 1);
      break;
    case 'liqdiv':
      need(cashFlowOf(player, holding) >= 2, 'Its cash flow is below 2');
      holding.impairment += 1;
      player.cash += 10;
      break;
    case 'wc':
      player.cash += 2 * player.holdings.length;
      break;
    case 'turn':
      need(!holding.restructured, 'It has already stopped declining');
      pay(player, P.TURNAROUND, holding);
      holding.restructured = true;
      break;
    case 'mgmt':
      need(target !== undefined, 'Choose a company');
      if (target) {
        need(riskOf(player, target) > 0, 'Its risk is already 0');
        pay(player, 6, target);
        target.riskMod -= 1;
      }
      break;
    case 'launch':
      moveMultiple(state, card.industry, 1);
      player.cash += 4;
      break;
    case 'buyback':
      need(target !== undefined, 'Choose a company');
      if (target) buyback(player, target, use.pillSide === true);
      break;
    case 'exitOpt':
      countExit(player, holding.cardId);
      liquidateHolding(state, playerIndex, holding.cardId, true);
      oweShortfall(player);
      break;
    case 'slb':
      need(!holding.onceUsed, 'That skill works once a game');
      holding.onceUsed = true;
      holding.impairment += 1;
      player.cash += P.SLB;
      break;
    case 'pledge':
      player.cash += state.multiples[card.industry];
      break;
    case 'securitize':
      need(!holding.onceUsed, 'That skill works once a game');
      holding.onceUsed = true;
      player.cash += printedLiquidation(holding);
      holding.liquidationSpent = true;
      break;
    default:
      throw new Error(`${card.name} has no active skill`);
  }
}

/** Uses a company's active skill: once a year each, two companies an operate action. */
export function useSkill(
  state: GameState,
  playerIndex: number,
  use: SkillUse
): void {
  const player = state.players[playerIndex];
  const holding = holdingOf(player, use.cardId);
  const card = companyOf(use.cardId);
  need(card.skillType === 'active', `${card.name} has no active skill`);
  need(skillActive(player, holding), 'Its needs are not all supplied');
  need(!holding.skillUsedThisYear, 'That skill has been used this year');
  const limit = hasSide(player, 'ACT') ? 1 : 2;
  const turn = openOperate(state, playerIndex);
  if (turn.skillsUsed >= limit)
    throw new Error(`At most ${limit} active skills an operate action`);
  holding.skillUsedThisYear = true;
  turn.skillsUsed += 1;
  note(state, playerIndex, `发动${card.name}的「${card.skillName}」`);
  skillEffect(state, playerIndex, holding, use);
}

/** Buys one efficiency marker; a company can be bought two over the whole game. */
export function buyEfficiency(
  state: GameState,
  playerIndex: number,
  cardId: string
): void {
  const player = state.players[playerIndex];
  const holding = holdingOf(player, cardId);
  need(!hasSide(player, 'PAS'), 'Your philosophy rules out buying efficiency');
  need(
    holding.boughtEfficiency < P.EFF_MAX,
    `${nameOf(cardId)} has bought its two efficiency markers`
  );
  const cost = efficiencyCost(player);
  need(cost <= player.cash, 'Not enough cash');
  const turn = openOperate(state, playerIndex);
  if (turn.boughtEfficiency)
    throw new Error('One efficiency marker an operate action');
  pay(player, cost, holding);
  holding.efficiency += 1;
  holding.boughtEfficiency += 1;
  turn.boughtEfficiency = true;
  note(state, playerIndex, `付 ${cost} 给${nameOf(cardId)}买 1 个效率标记`);
}

/** What accelerating the company costs: its reinvestment, at least 1, plus 6. */
export function accelerateCost(
  table: Table,
  seat: Seat,
  holding: Holding
): number {
  return Math.max(1, reinvestCost(table, seat, holding)) + P.ACCEL_ADD;
}

/** Pays the reinvestment plus 6 to walk a cell now; the settlement step still comes on top. */
export function accelerate(
  state: GameState,
  playerIndex: number,
  cardId: string
): void {
  const player = state.players[playerIndex];
  const holding = holdingOf(player, cardId);
  need(stepBlock(player, holding) === null, `${nameOf(cardId)} cannot grow now`);
  const cost = accelerateCost(state, player, holding);
  need(cost <= player.cash, 'Not enough cash');
  const turn = openOperate(state, playerIndex);
  if (turn.accelerated) throw new Error('One acceleration an operate action');
  pay(player, cost, holding);
  turn.accelerated = true;
  note(state, playerIndex, `付 ${cost} 加速${nameOf(cardId)}`);
  growStep(state, playerIndex, holding);
}

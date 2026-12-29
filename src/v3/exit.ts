import { companyOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { holdingOf, nameOf, oweShortfall } from '#src/v3/effects';
import { playSideCard, sideCardCost } from '#src/v3/acquire';
import { liquidateHolding } from '#src/v3/leaving';
import {
  askOf,
  hasRoom,
  hasSide,
  hasSkill,
  saleBase,
  salvageCash,
} from '#src/v3/rules';
import { askOthers, sellToBank } from '#src/v3/sale';
import type { GameState } from '#src/v3/state';
import { claimSlot } from '#src/v3/turn';
import type { Holding, Player, Seat } from '#src/v3/types';

/** A company bought this year cannot leave until the settlement, with a few exceptions. */
export function isLocked(player: Seat, holding: Holding): boolean {
  if (!holding.isNew) return false;
  if (companyOf(holding.cardId).stage === 'D') return false;
  if (hasSide(player, 'SHORT')) return false;
  return !hasSkill(player, holding, 'liquidity');
}

/** A liquidation made by choice earns an exit marker and 残值 from another of your companies. */
export function countExit(player: Player, leavingCardId: string): void {
  player.exits += 1;
  player.cash += salvageCash(player, leavingCardId);
}

function openExit(
  state: GameState,
  playerIndex: number,
  cardId: string
): Holding {
  const player = state.players[playerIndex];
  const holding = holdingOf(player, cardId);
  if (isLocked(player, holding))
    throw new Error(`${nameOf(cardId)} was bought this year and is locked`);
  return holding;
}

/**
 * Announces a sale. Other players may offer more than the bank would pay; when nobody can,
 * or in the last action after the end is triggered, the bank buys it at once.
 */
export function sellCompany(
  state: GameState,
  playerIndex: number,
  cardId: string,
  controlPremium = false
): void {
  const player = state.players[playerIndex];
  const holding = openExit(state, playerIndex, cardId);
  const { industry } = companyOf(cardId);
  if (hasSide(player, 'LONG'))
    throw new Error('Your philosophy only lets you liquidate');
  if (holding.pillMarkers > 0)
    throw new Error('A company under a poison pill can only be liquidated');
  if (saleBase(player, holding) <= 0)
    throw new Error('A company with a sale base of 0 can only be liquidated');
  if (controlPremium && state.multiples[industry] >= P.MMAX)
    throw new Error('The multiple cannot be read any higher');
  if (controlPremium && sideCardCost(player, 'ctrl') > player.cash)
    throw new Error('Not enough cash');
  const turn = claimSlot(state, playerIndex, 'exit');
  turn.closed = true;
  // Paid before the money of the sale arrives.
  if (controlPremium) playSideCard(state, player, 'ctrl');

  const ask = askOf(state, player, holding, controlPremium);
  if (!askOthers(state, playerIndex, holding, ask))
    sellToBank(state, playerIndex, cardId, ask);
}

export function liquidateCompany(
  state: GameState,
  playerIndex: number,
  cardId: string
): void {
  const player = state.players[playerIndex];
  const holding = openExit(state, playerIndex, cardId);
  const turn = claimSlot(state, playerIndex, 'exit');
  turn.closed = true;
  const wasFull = !hasRoom(player);
  const shell = hasSkill(player, holding, 'shell');
  countExit(player, cardId);
  liquidateHolding(state, playerIndex, cardId);
  oweShortfall(player);
  turn.freeAcquire = wasFull || shell || hasSide(player, 'K');
}

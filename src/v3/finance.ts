import { P } from '#src/v3/data/params';
import { holdingOf, nameOf, note, payOthers } from '#src/v3/effects';
import {
  buybackPrice,
  debtProceeds,
  debtRoom,
  dilutionMarkers,
  equityProceeds,
  hasSide,
  mayIssueDebt,
  mayIssueEquity,
} from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import { claimSlot } from '#src/v3/turn';

/** Puts a debt marker on a company and pays out the proceeds. Also what 授信 does. */
export function placeDebt(
  state: GameState,
  playerIndex: number,
  cardId: string
): void {
  const player = state.players[playerIndex];
  const holding = holdingOf(player, cardId);
  if (!mayIssueDebt(state, player)) throw new Error('You cannot issue debt');
  if (debtRoom(state, player, holding) < 1)
    throw new Error(`${nameOf(cardId)} cannot carry another debt marker`);
  const proceeds = debtProceeds(state, player);
  holding.debt += 1;
  player.cash += proceeds;
  payOthers(state, playerIndex, 'underwrite', 3);
  note(state, playerIndex, `在${nameOf(cardId)}上发债，得 ${proceeds} 现金`);
}

export function issueDebt(
  state: GameState,
  playerIndex: number,
  cardId: string
): void {
  const turn = claimSlot(state, playerIndex, 'finance');
  if (turn.issued) throw new Error('One issue of debt or equity an action');
  placeDebt(state, playerIndex, cardId);
  turn.issued = true;
}

const BOTH_WAYS = 'No issue and buyback on one company in the same action';

export function issueEquity(
  state: GameState,
  playerIndex: number,
  cardId: string
): void {
  const player = state.players[playerIndex];
  const holding = holdingOf(player, cardId);
  if (!mayIssueEquity(player, holding))
    throw new Error(`You cannot issue equity on ${nameOf(cardId)}`);
  if (state.turn?.boughtBack.includes(cardId)) throw new Error(BOTH_WAYS);
  const turn = claimSlot(state, playerIndex, 'finance');
  if (turn.issued) throw new Error('One issue of debt or equity an action');
  const proceeds = equityProceeds(state, player, holding);
  holding.diluted = true;
  player.cash += proceeds;
  player.issuedEquityThisYear = true;
  turn.issued = true;
  turn.issuedOn.push(cardId);
  payOthers(state, playerIndex, 'underwrite', 3);
  note(state, playerIndex, `在${nameOf(cardId)}上增发，得 ${proceeds} 现金`);
}

export function repayDebt(
  state: GameState,
  playerIndex: number,
  cardId: string
): void {
  const player = state.players[playerIndex];
  const holding = holdingOf(player, cardId);
  if (holding.debt < 1) throw new Error('No debt marker on that company');
  if (player.cash < P.DEBT) throw new Error('Repaying a marker takes 20 cash');
  claimSlot(state, playerIndex, 'finance');
  holding.debt -= 1;
  player.cash -= P.DEBT;
  note(state, playerIndex, `还掉${nameOf(cardId)}上的 1 个债务标记`);
}

/**
 * Pays the bank to take one dilution marker off a company, whichever side it lies on. With
 * markers on both sides `pillSide` says which; without it the dilution side goes first.
 */
export function buyBack(
  state: GameState,
  playerIndex: number,
  cardId: string,
  pillSide = false
): void {
  const player = state.players[playerIndex];
  const holding = holdingOf(player, cardId);
  if (hasSide(player, 'CMP')) throw new Error('Compounding does not buy back');
  if (dilutionMarkers(holding) === 0)
    throw new Error('No dilution marker on that company');
  if (state.turn?.boughtBack.includes(cardId))
    throw new Error('One buyback on a company an action');
  if (state.turn?.issuedOn.includes(cardId)) throw new Error(BOTH_WAYS);
  const price = buybackPrice(state, player, holding);
  if (price > player.cash) throw new Error('Not enough cash to buy back');
  const turn = claimSlot(state, playerIndex, 'finance');
  if (holding.pillMarkers > 0 && (pillSide || !holding.diluted))
    holding.pillMarkers -= 1;
  else holding.diluted = false;
  player.cash -= price;
  turn.boughtBack.push(cardId);
  note(state, playerIndex, `回购${nameOf(cardId)}上的 1 个稀释标记，付 ${price} 现金`);
}

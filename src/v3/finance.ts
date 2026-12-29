import { P } from '#src/v3/data/params';
import { holdingOf, nameOf, note, payOthers } from '#src/v3/effects';
import {
  debtProceeds,
  debtRoom,
  equityProceeds,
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

export function issueEquity(
  state: GameState,
  playerIndex: number,
  cardId: string
): void {
  const player = state.players[playerIndex];
  const holding = holdingOf(player, cardId);
  if (!mayIssueEquity(player, holding))
    throw new Error(`You cannot issue equity on ${nameOf(cardId)}`);
  const turn = claimSlot(state, playerIndex, 'finance');
  if (turn.issued) throw new Error('One issue of debt or equity an action');
  const proceeds = equityProceeds(state, player, holding);
  holding.diluted = true;
  player.cash += proceeds;
  player.issuedEquityThisYear = true;
  // Equity raised on a company bought this year comes off what it scores at cost.
  if (holding.isNew) holding.paid = Math.max(0, holding.paid - proceeds);
  turn.issued = true;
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

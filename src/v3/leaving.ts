import { companyOf } from '#src/v3/cards';
import { cashOut, detach, discardCompany, drawDrivers, note } from '#src/v3/effects';
import { P } from '#src/v3/data/params';
import { hasReward, hasSkill, liquidationValue } from '#src/v3/rules';
import type { GameState, Turn } from '#src/v3/state';
import type { Player } from '#src/v3/types';

/**
 * Liquidates a company for the value on its card. Its debt is repaid out of the
 * proceeds first, which can leave the owner's cash negative. Forced liquidations and
 * voluntary ones share this part.
 */
export function liquidateHolding(
  state: GameState,
  playerIndex: number,
  cardId: string,
  exitOption = false
): number {
  const player = state.players[playerIndex];
  const holding = player.holdings.find(held => held.cardId === cardId);
  if (!holding) throw new Error('Not your company');
  const proceeds = liquidationValue(player, holding, exitOption);
  const breakup = hasSkill(player, holding, 'breakup');
  detach(state, playerIndex, cardId);
  cashOut(player, holding, proceeds);
  if (breakup) drawDrivers(state, playerIndex, 2);
  note(state, playerIndex, `清算${companyOf(cardId).name}，得 ${proceeds} 现金`);
  discardCompany(state, playerIndex, cardId);
  return proceeds;
}

/**
 * Opens the one purchase an exit can allow. `entitled` covers the ways that cost nothing: a
 * full table before the exit, 市场定价派 and 壳资源. Anyone else needs 资产轮动 and pays for it.
 */
export function allowPurchase(turn: Turn, player: Player, entitled: boolean): void {
  turn.freeAcquire = entitled || hasReward(player, 'rotation');
  turn.freeAcquireFee = entitled ? 0 : P.ROTATE_CASH;
}

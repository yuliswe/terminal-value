import { companyOf } from '#src/v3/cards';
import { cashOut, detach, drawDrivers, note } from '#src/v3/effects';
import { hasSkill, liquidationValue } from '#src/v3/rules';
import type { GameState } from '#src/v3/state';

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
  state.companyDiscard.push(cardId);
  if (breakup) drawDrivers(state, playerIndex, 2);
  note(state, playerIndex, `清算${companyOf(cardId).name}，得 ${proceeds} 现金`);
  return proceeds;
}

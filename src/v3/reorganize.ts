import { companyOf, isCompany } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { drawCompany } from '#src/v3/decks';
import { drawDrivers, nameOf, note } from '#src/v3/effects';
import { newHolding } from '#src/v3/holding';
import { stakedBy } from '#src/v3/reports';
import { mayAcquire, purchasePrice } from '#src/v3/rules';
import { founderPrice } from '#src/v3/setup';
import { decisionOf } from '#src/v3/state';
import type { GameState } from '#src/v3/state';
import { claimSlot, hasDisc, turnOf } from '#src/v3/turn';
import type { ActionSlot, Player } from '#src/v3/types';

/** Where the disc goes: on 收购, or else on the first slot still free. */
const DISC_ORDER: ActionSlot[] = ['acquire', 'research', 'operate', 'finance', 'exit'];

/** Cash with the player's own money on reports added back, which is how it is counted here. */
function meansOf(state: GameState, playerIndex: number): number {
  return state.players[playerIndex].cash + stakedBy(state.reports, playerIndex);
}

/**
 * Whether the player could buy any company in the company section or in hand, at today's
 * price. Flagships do not count, nor does the premium for buying straight from the market.
 */
function canAffordAny(state: GameState, playerIndex: number): boolean {
  const player = state.players[playerIndex];
  const means = meansOf(state, playerIndex);
  return [...state.market, ...player.hand].some(cardId => {
    if (cardId === null || !isCompany(cardId)) return false;
    const card = companyOf(cardId);
    return (
      mayAcquire(state, player, card) && purchasePrice(state, player, card) <= means
    );
  });
}

/** Why the player cannot reorganize, or null. */
export function reorganizeBlock(
  state: GameState,
  playerIndex: number
): string | null {
  const player = state.players[playerIndex];
  if (player.holdings.length > 0) return 'You still have companies';
  if (!hasDisc(player)) return 'You have no action disc left';
  return meansOf(state, playerIndex) > P.REORG_CASH &&
    canAffordAny(state, playerIndex)
    ? 'You can still afford a company'
    : null;
}

/** Everything in hand goes to the discards; the companies are shown when cash was above 90. */
function discardHand(state: GameState, playerIndex: number, shown: boolean): void {
  const player = state.players[playerIndex];
  const companies = player.hand.filter(isCompany);
  if (shown && companies.length > 0)
    note(state, playerIndex, `亮出手牌里的公司：${companies.map(nameOf).join('、')}`);
  state.companyDiscard.push(...companies);
  state.driverDiscard.push(...player.hand.filter(cardId => !isCompany(cardId)));
  if (player.hand.length > 0)
    note(state, playerIndex, `弃掉全部 ${player.hand.length} 张手牌`);
  player.hand = [];
}

function topUp(state: GameState, playerIndex: number): void {
  const missing = P.REORG_CASH - meansOf(state, playerIndex);
  if (missing <= 0) return;
  state.players[playerIndex].cash += missing;
  note(state, playerIndex, `从银行补 ${missing} 现金`);
}

/** Turns company cards up until two can be bought at the price strip, or none are left. */
function turnUp(state: GameState, player: Player): string[] {
  const options: string[] = [];
  const rejected: string[] = [];
  while (options.length < P.REORG_PICK) {
    const cardId = drawCompany(state);
    if (cardId === null) break;
    const affordable =
      founderPrice(state, cardId) <= player.cash &&
      mayAcquire(state, player, companyOf(cardId));
    (affordable ? options : rejected).push(cardId);
  }
  // Kept aside until now, so that a reshuffle cannot bring the same cards round again.
  state.companyDiscard.push(...rejected);
  return options;
}

function finish(state: GameState, playerIndex: number): void {
  const drawn = drawDrivers(state, playerIndex, P.REORG_DRAW);
  state.players[playerIndex].reorgs += 1;
  note(
    state,
    playerIndex,
    `抽 ${drawn.length} 张驱动牌，拿 1 个破产重组标记，终局 −${P.REORG_PTS} 分`
  );
}

/**
 * Bankruptcy reorganization: instead of an action, a player with no company starts again
 * with 90 cash, one of two companies and four driver cards, for 30 points at the end.
 */
export function reorganize(state: GameState, playerIndex: number): void {
  const turn = turnOf(state, playerIndex);
  if (turn.slot !== null)
    throw new Error('You have already taken your action this turn');
  const block = reorganizeBlock(state, playerIndex);
  if (block) throw new Error(block);
  const player = state.players[playerIndex];
  const slot = DISC_ORDER.find(free => !player.usedSlots.includes(free));
  if (!slot) throw new Error('You have no action disc left');
  // Like a pass, this does not count as having done the action the disc lies on.
  claimSlot(state, playerIndex, slot).closed = true;
  note(state, playerIndex, '宣布破产重组');
  discardHand(state, playerIndex, meansOf(state, playerIndex) > P.REORG_CASH);
  topUp(state, playerIndex);
  const options = turnUp(state, player);
  if (options.length > 0)
    state.pending.unshift({ kind: 'reorgBuy', playerIndex, options });
  else {
    note(state, playerIndex, '没有买得起的公司，这次不买');
    finish(state, playerIndex);
  }
}

/** Buys one of the cards turned up at the price strip, as a founder company is bought. */
export function buyAfterReorg(state: GameState, cardId: string): void {
  const { playerIndex, options } = decisionOf(state, 'reorgBuy');
  if (!options.includes(cardId)) throw new Error('Not one of the cards turned up');
  const player = state.players[playerIndex];
  const price = founderPrice(state, cardId);
  player.cash -= price;
  player.holdings.push(newHolding(cardId, price));
  state.companyDiscard.push(...options.filter(other => other !== cardId));
  note(state, playerIndex, `破产重组：以 ${price} 现金买下${nameOf(cardId)}`);
  state.pending.shift();
  finish(state, playerIndex);
}

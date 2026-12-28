import { type Handler, takeSlot } from '#src/game/actions/common';
import { DEBT_CASH } from '#src/game/constants';
import { addLog, placeGrowth } from '#src/game/draft';
import { ensure } from '#src/game/errors';
import { finishMainAction } from '#src/game/flow';
import {
  debtCap,
  debtProceeds,
  equityProceeds,
  skillOf,
} from '#src/game/rules';
import type { Action, GameState } from '#src/game/types';

type FinanceAction = Extract<Action, { type: 'finance' }>;

function issueDebt(draft: GameState, playerIndex: number): number {
  const player = draft.players[playerIndex];
  ensure(player.philosophies.financing !== 'equity', '股权派不能发债');
  ensure(player.debt < debtCap(player), '债务标记已经到上限');
  const proceeds = debtProceeds(player);
  player.debt += 1;
  player.cash += proceeds;
  return proceeds;
}

function issueEquity(draft: GameState, playerIndex: number): number {
  const player = draft.players[playerIndex];
  ensure(player.philosophies.financing !== 'leverage', '杠杆派不能增发');
  const proceeds = equityProceeds(player);
  player.dilution += 1;
  player.cash += proceeds;
  // Financing round: every new share issue funds a growth marker.
  for (const holding of player.holdings) {
    if (skillOf(holding) === 'financingRound')
      placeGrowth({ draft, playerIndex, holding, count: 1 });
  }
  return proceeds;
}

function describe(action: FinanceAction, proceeds: number): string {
  const parts: string[] = [];
  if (action.raise === 'debt') parts.push(`发债得 ${proceeds}`);
  if (action.raise === 'equity') parts.push(`增发得 ${proceeds}`);
  if (action.repay > 0) parts.push(`还掉 ${action.repay} 个债务标记`);
  return parts.length ? parts.join('，') : '什么都没做';
}

export const finance: Handler<FinanceAction> = (draft, playerIndex, action) => {
  const player = draft.players[playerIndex];
  const repay = Math.floor(action.repay);
  ensure(repay >= 0 && repay <= player.debt, '还债数量不对');
  takeSlot(draft, player, 'finance');

  player.debt -= repay;
  let proceeds = 0;
  if (action.raise === 'debt') proceeds = issueDebt(draft, playerIndex);
  if (action.raise === 'equity') proceeds = issueEquity(draft, playerIndex);
  player.cash -= repay * DEBT_CASH;
  ensure(player.cash >= 0, '现金不够还债');

  addLog(
    draft,
    playerIndex,
    `${player.name} 融资：${describe(action, proceeds)}`
  );
  finishMainAction(draft);
};

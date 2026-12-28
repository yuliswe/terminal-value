import { MAX_YEARS, ACTIONS_PER_YEAR } from '#src/game/constants';
import { MACROS } from '#src/game/data/macros';
import { addLog } from '#src/game/draft';
import { scoreGame } from '#src/game/scoring';
import { beginSettlement, runSettlement } from '#src/game/settlement';
import type { GameState } from '#src/game/types';

function finishGame(draft: GameState): void {
  draft.phase = 'finished';
  draft.decision = null;
  draft.result = scoreGame(draft);
  const names = draft.result.winners.map(index => draft.players[index].name);
  addLog(draft, null, `游戏结束，${names.join('、')} 获胜`, 'system');
}

function startNextYear(draft: GameState): void {
  const count = draft.players.length;
  draft.year += 1;
  draft.startIndex = (draft.startIndex + 1) % count;
  draft.macro = draft.macroDeck.pop() ?? 'calm';
  draft.phase = 'playing';
  draft.settlement = null;
  draft.turn = {
    playerIndex: draft.startIndex,
    actionsDone: 0,
    stage: { kind: 'choose' },
    final: false,
    claimed: false,
    canUndo: false,
  };
  addLog(
    draft,
    null,
    `第 ${draft.year} 年开始，今年的宏观牌：${MACROS[draft.macro].name}`,
    'system'
  );
}

/** Continues the year-end settlement after it starts or a choice comes in. */
export function resumeSettlement(draft: GameState): void {
  if (!runSettlement(draft)) return;
  if (draft.year >= MAX_YEARS) finishGame(draft);
  else startNextYear(draft);
}

function startFinalTurn(draft: GameState): void {
  const next = draft.finalQueue.shift();
  if (next === undefined) {
    finishGame(draft);
    return;
  }
  draft.turn = {
    playerIndex: next,
    actionsDone: draft.turn.actionsDone,
    stage: { kind: 'choose' },
    final: true,
    claimed: false,
    canUndo: false,
  };
}

export function advanceTurn(draft: GameState): void {
  if (draft.trigger !== null) {
    startFinalTurn(draft);
    return;
  }
  const count = draft.players.length;
  const actionsDone = draft.turn.actionsDone + 1;
  if (actionsDone >= ACTIONS_PER_YEAR * count) {
    beginSettlement(draft);
    resumeSettlement(draft);
    return;
  }
  draft.turn = {
    playerIndex: (draft.startIndex + actionsDone) % count,
    actionsDone,
    stage: { kind: 'choose' },
    final: false,
    claimed: false,
    canUndo: false,
  };
}

/**
 * After the main action the turn waits for the player: they may place a
 * milestone marker, take the turn back, or confirm that it is over.
 */
export function finishMainAction(draft: GameState): void {
  draft.turn.stage = { kind: 'confirm' };
}

/** The player who placed the fifth marker stops; everyone else acts once more. */
export function triggerEnd(draft: GameState, playerIndex: number): void {
  const count = draft.players.length;
  draft.trigger = playerIndex;
  draft.finalQueue = Array.from(
    { length: count - 1 },
    (_, offset) => (playerIndex + 1 + offset) % count
  );
  addLog(
    draft,
    playerIndex,
    `${draft.players[playerIndex].name} 放下第 5 个里程碑标记，终局触发。行业倍数不再变动，其他人各做最后一个行动`,
    'system'
  );
}

import { P } from '#src/v3/data/params';
import type { DecisionKind } from '#src/v3/state';
import type { GameView } from '#src/v3/view';

const DECIDING: Record<DecisionKind, string> = {
  founder: '选创始公司',
  bid: '决定要不要出价竞购',
  answerBid: '决定跟价还是放手',
  raise: '决定要不要加价',
  answerRaise: '决定跟价还是放手',
  keep: '选留下哪些牌',
  follow: '决定跟不跟',
  offer: '决定出不出价',
  pickOffer: '选买家',
  reorgBuy: '选重组后买哪家公司',
  pickMarket: '捡漏',
  lender: '决定要不要用授信',
  takeover: '决定接受收购还是启动毒丸',
  spinout: '选技术转让给哪家公司',
  reinvest: '再投资',
  default: '选择清算哪家公司',
  tile: '翻定理念板块',
  discard: '弃手牌',
};

/** One line saying who the game is waiting for and what they are doing. */
export function waitingText(game: GameView): string {
  if (game.awaited === null) return '';
  const { name } = game.players[game.awaited];
  const [decision] = game.pending;
  return `等 ${name} ${decision ? DECIDING[decision.kind] : '行动'}…`;
}

/** What the viewer is being asked for, when the game is waiting for their decision. */
export function askedText(kind: DecisionKind): string {
  return `请你${DECIDING[kind]}`;
}

/** Which round of actions this is; everybody acts once in each. */
export function roundOf(game: GameView): number {
  return Math.min(
    P.NACT,
    Math.floor(game.turnNumber / game.players.length) + 1
  );
}

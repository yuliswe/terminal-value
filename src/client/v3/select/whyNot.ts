import { faceOf } from '#src/client/v3/cards/tileAbout';
import { type Mode, wantedIn } from '#src/client/v3/select/mode';
import { cardSets } from '#src/client/v3/select/plays';
import { modeName } from '#src/client/v3/select/prompt';
import { cardNameOf, companyOf, isCompany } from '#src/v3/cards';
import { INDUSTRY_NAME } from '#src/v3/data/names';
import { P } from '#src/v3/data/params';
import { sectionOf } from '#src/v3/effects';
import type { Action } from '#src/v3/game';
import { refusalText } from '#src/v3/refusalText';
import { acquireBan } from '#src/v3/rules';
import type { SideId } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

/**
 * Why a card that is greyed out cannot be chosen. The server tried every move and kept the
 * engine's reason for each one it refused; this picks the ones about the card and says them
 * in the player's words.
 */

/** What each kind of move is called when a card is refused for more than one of them. */
const MOVE_NAMES: Partial<Record<Action['kind'], string>> = {
  acquire: '收购',
  buyDirect: '收购',
  hostile: '恶意收购',
  sell: '出售',
  liquidate: '清算',
  issueDebt: '发债',
  issueEquity: '增发',
  repay: '还债',
  buyback: '回购',
  accelerate: '加速',
  useSkill: '发动技能',
  playDriver: '打出驱动牌',
  researchMarket: '调研',
  order: '外购',
};

/** A philosophy ban, with the numbers that make it bite. */
function banText(game: GameView, side: SideId, cardId: string): string {
  const { name } = faceOf(side).side;
  const { industry } = companyOf(cardId);
  const cells = (game.multiples[industry] - game.bases[industry]) / P.MSTEP;
  const trade = INDUSTRY_NAME[industry];
  switch (side) {
    case 'G':
      return `你翻定了「${name}」，不能收购衰退期的公司`;
    case 'V':
      return `你翻定了「${name}」，不能收购初创期的公司`;
    case 'CON':
      return `你翻定了「${name}」：${trade}倍数比基准高 ${cells} 格，高 ${P.CON_TOL + 1} 格或更多就不能收购`;
    case 'MOM':
      return `你翻定了「${name}」：${trade}倍数低于基准，不能收购`;
    default:
      return '你的理念不允许现在收购这家公司';
  }
}

/** The company a move would buy, when it buys one. */
function boughtIn(game: GameView, action: Action): string | null {
  if (action.kind === 'acquire' || action.kind === 'hostile') return action.cardId;
  if (action.kind !== 'buyDirect') return null;
  return sectionOf(game, action.section)[action.marketIndex];
}

function reasonOf(game: GameView, action: Action, error: string): string {
  const bought = boughtIn(game, action);
  if (
    error.includes('Your philosophy does not allow buying') &&
    bought &&
    game.you !== null
  ) {
    const side = acquireBan(game, game.players[game.you], companyOf(bought));
    if (side) return banText(game, side, bought);
  }
  return refusalText(error);
}

/** Why the card cannot be added to what is chosen in this mode; always something to say. */
export function whyNot(
  game: GameView,
  mode: Mode,
  chosen: string[],
  cardId: string
): string {
  const wanted = wantedIn(game, mode);
  const about = game.refused.filter(
    ({ action }) =>
      wanted(action) &&
      cardSets(game, action).some(
        cards => cards.includes(cardId) && chosen.every(card => cards.includes(card))
      )
  );
  const reasons = about.map(({ action, error }) => reasonOf(game, action, error));
  // Each move is named only when different moves are refused for different reasons.
  const mixed =
    new Set(reasons).size > 1 &&
    new Set(about.map(({ action }) => action.kind)).size > 1;
  const lines = about.map(({ action }, at) => {
    const move = MOVE_NAMES[action.kind];
    return mixed && move ? `${move}：${reasons[at]}` : reasons[at];
  });
  const name = isCompany(cardId) ? cardNameOf(cardId) : `「${cardNameOf(cardId)}」`;
  const said = [...new Set(lines)].slice(0, 3);
  if (said.length > 0) return `${name}现在不能选。${said.join('；')}。`;
  return chosen.length > 0
    ? `${name}和已经选的牌配不上。`
    : `「${modeName(game, mode)}」里用不到${name}。`;
}

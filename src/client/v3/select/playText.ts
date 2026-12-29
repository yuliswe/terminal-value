import { faceOf } from '#src/client/v3/cards/tileAbout';
import { SLOT_NAMES } from '#src/client/v3/labels';
import { finalBecause } from '#src/client/v3/options';
import type { GamePlay } from '#src/client/v3/select/plays';
import { cardNameOf, companyOf, isCompany } from '#src/v3/cards';
import { ELEMENT_NAME, INDUSTRY_NAME } from '#src/v3/data/names';
import type { Action } from '#src/v3/game';
import { OPENING_NAME } from '#src/v3/reports';
import { skillHolder } from '#src/v3/rules';
import type { GameView } from '#src/v3/view';

/**
 * What the buttons say: the move and its cards. What a move costs, brings or changes is
 * left for the player to work out.
 */

/** Where the words are for: the game and the viewer's seat. */
type Place = { game: GameView; me: number };
type Of<K extends Action['kind']> = Extract<Action, { kind: K }>;

export function cardName(cardId: string): string {
  const name = cardNameOf(cardId);
  return isCompany(cardId) ? name : `「${name}」`;
}

function names(cardIds: string[]): string {
  return cardIds.map(cardName).join('、');
}

function drawText({ game, me }: Place): string {
  const extra = skillHolder(game.players[me], 'research') ? 1 : 0;
  return `从牌库抽 ${3 + extra} 张驱动牌，留 ${2 + extra} 张`;
}

function driverText({ cardId, target, customer }: Of<'playDriver'>): string {
  const targets = [target, customer].flatMap(id => id ?? []);
  const use = targets.length > 0 ? `用在${targets.map(cardName).join('和')}` : '';
  return `打出${cardName(cardId)}${use}`;
}

function skillText(action: Of<'useSkill'>): string {
  const what = `发动「${companyOf(action.cardId).skillName}」`;
  // Which way to move which multiple is the player's choice, not a hint.
  if (action.industry)
    return `${what}：${INDUSTRY_NAME[action.industry]} ${action.up ? '+1' : '−1'} 格`;
  if (!action.target) return what;
  if (action.pillSide === undefined)
    return `${what}用在${cardName(action.target)}`;
  return `${what}：拿掉${cardName(action.target)}的${action.pillSide ? '毒丸' : '稀释'}标记`;
}

/** Names a move by what is done and to which card. */
export function playText(place: Place, { action }: Pick<GamePlay, 'action'>): string {
  const market = (index: number): string =>
    cardName(place.game.market[index] ?? '');
  switch (action.kind) {
    case 'researchMarket':
      return `调研：拿走${market(action.marketIndex)}`;
    case 'researchDeck':
      return drawText(place);
    case 'openReport':
      return `起手：${OPENING_NAME[action.direction]}${INDUSTRY_NAME[action.industry]}，押 ${action.stake}`;
    case 'acquire':
      return `${action.illiquidity ? '打出「流动性折价」' : ''}收购${cardName(action.cardId)}`;
    // The amount is the choice itself. What it does to the owner is not said.
    case 'hostile':
      return `报价 ${action.offer} 收购${cardName(action.cardId)}`;
    case 'playDriver':
      return driverText(action);
    case 'useSkill':
      return skillText(action);
    case 'accelerate':
      return `加速${cardName(action.cardId)}`;
    case 'issueDebt':
      return `发债 ${cardName(action.cardId)}`;
    case 'issueEquity':
      return `增发 ${cardName(action.cardId)}`;
    case 'repay':
      return `还债 ${cardName(action.cardId)}`;
    case 'sell':
      return `${action.controlPremium ? '打出「控制权溢价」' : ''}出售${cardName(action.cardId)}`;
    case 'liquidate':
    case 'default':
      return `清算${cardName(action.cardId)}`;
    case 'order':
      return `下单：${cardName(action.cardId)}向${cardName(action.supplierCardId)}买${ELEMENT_NAME[action.need]}`;
    case 'cancelOrder':
      return `取消订单：${cardName(action.cardId)}的${ELEMENT_NAME[action.need]}`;
    case 'pass':
      return `空过「${SLOT_NAMES[action.slot]}」`;
    case 'discard':
      return `弃掉${names(action.cardIds)}`;
    case 'keep':
      return `留下${names(action.cardIds)}`;
    case 'pickMarket':
      return action.marketIndex === null
        ? '不拿'
        : `拿走${market(action.marketIndex)}`;
    case 'lender':
      return action.cardId === null ? '不发债' : `发债 ${cardName(action.cardId)}`;
    case 'spinout':
      return `效率标记放在${cardName(action.cardId)}上`;
    case 'tile':
      return `翻定 ${faceOf(action.side).side.name}`;
    case 'founder':
    case 'reorgBuy':
      return `买下${cardName(action.cardId)}`;
    default:
      return '';
  }
}

const DECISION_KINDS: Action['kind'][] = [
  'discard',
  'keep',
  'pickMarket',
  'lender',
  'default',
  'spinout',
  'founder',
  'reorgBuy',
  'tile',
];

/** What happens first when a sale will be put to the other players. */
function inquiryWarning({ action }: GamePlay): string[] {
  return action.kind === 'sell' && action.asks
    ? [`出售${cardName(action.cardId)}：先向其他玩家询价，宣布后不能收回。`]
    : [];
}

/** A warning when one of these moves cannot be taken back. */
export function finalWarning(game: GameView, plays: GamePlay[]): string {
  const inquiries = plays.flatMap(inquiryWarning);
  const final = plays.some(
    play =>
      inquiryWarning(play).length === 0 &&
      (DECISION_KINDS.includes(play.action.kind) ||
        finalBecause(game, play.action) !== null)
  );
  return [...new Set(inquiries), ...(final ? ['确认之后不能撤销'] : [])].join('');
}

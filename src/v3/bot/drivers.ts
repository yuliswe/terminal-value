import { cashRate, RATES, yearsLeft } from '#src/v3/bot/cash';
import type { Known } from '#src/v3/bot/value';
import { cardOf, companyOf, driverSpecOf, isReportType } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { stepBlock } from '#src/v3/growth';
import { driverLimit } from '#src/v3/operate';
import {
  cashFlowOf,
  customersOf,
  dilutionMarkers,
  driverCost,
  hasReward,
  hasSide,
  liquidationValue,
  reinvestCost,
  riskOf,
  saleBase,
  stageOf,
} from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import type { DriverType, Holding, Player } from '#src/v3/types';

/** What an unseen driver card is taken to be worth with years to go. */
const DRAWN = 6;
/** A card with no use yet may still find one. */
const NO_USE_YET = 0.4;
/** How much of what a card would do now counts while it is still in hand. */
const IN_HAND = 0.6;
/** Cards beyond those that can still be played, and how many more 组合经营 makes playable. */
const SURPLUS_SHARE = 0.15;
const COMBO_EXTRA = 1;
/**
 * 恶意收购 waits in hand for an industry to fall below its baseline, so it is worth more
 * than the cards still there at year end, most of which found no use.
 */
const RAID_VALUE = 7;
/** A research report pays its opener once it is played, whoever follows. */
const REPORT_VALUE = 12;

/** What an unseen driver card is worth: less as the years to play it in run out. */
export function drawValue(state: GameState): number {
  return DRAWN * Math.min(1, yearsLeft(state) / 4);
}

function isYoung(holding: Holding): boolean {
  return ['S', 'G'].includes(stageOf(holding));
}

function inDecline(holding: Holding): boolean {
  return stageOf(holding) === 'D' && !holding.restructured;
}

/** The multiple the company scores its cash flow at; none while it is in decline. */
function scoreMultiple(state: GameState, player: Player, holding: Holding): number {
  if (inDecline(holding)) return 0;
  const { industry } = companyOf(holding.cardId);
  const read = hasSide(player, 'K')
    ? state.multiples[industry]
    : P.TB - riskOf(player, holding);
  return Math.max(0, read - P.DIL_TM * dilutionMarkers(holding));
}

/** What 1 more cash flow a year on the company is worth: the cash, and the score. */
function perFlow(state: GameState, player: Player, holding: Holding): number {
  const years = RATES.slice(0, yearsLeft(state)).reduce((sum, rate) => sum + rate, 0);
  return years + scoreMultiple(state, player, holding);
}

function bestOf(holdings: Holding[], value: (holding: Holding) => number): number {
  return Math.max(0, ...holdings.map(value));
}

/** What scoring by cash flow again adds to a company in decline. */
function restructured(player: Player, holding: Holding): number {
  const cashFlow = cashFlowOf(player, holding) + 2 * holding.impairment;
  return cashFlow * (P.TB - riskOf(player, holding)) - liquidationValue(player, holding);
}

/** What the card would do for the player if it were played now, before its cost. */
function effectOf(state: GameState, index: number, type: DriverType): number {
  const player = state.players[index];
  const { holdings } = player;
  const rate = cashRate(state, index);
  const flow = (holding: Holding): number => perFlow(state, player, holding);
  const grown = holdings.filter(holding => !isYoung(holding));
  const young = holdings.filter(isYoung);
  switch (type) {
    case 'margin':
      return bestOf(grown, holding => 2 * flow(holding));
    case 'scale':
      return bestOf(young, holding => 2 * flow(holding));
    case 'wacc':
    case 'moat':
      return hasSide(player, 'K')
        ? 0
        : bestOf(
            holdings.filter(held => !inDecline(held) && riskOf(player, held) > 0),
            holding => cashFlowOf(player, holding)
          );
    case 'rnd':
      return bestOf(
        young.filter(holding => stepBlock(player, holding) === null),
        holding => reinvestCost(state, player, holding) * rate
      );
    case 'syn':
      return bestOf(holdings, holding =>
        bestOf(customersOf(player, holding), other => 2 * flow(other) + 2 * flow(holding))
      );
    case 'restr':
      return bestOf(grown.filter(inDecline), holding => restructured(player, holding));
    case 'norm':
      return bestOf(
        holdings.filter(holding => holding.impairment > 0),
        holding => 2 * flow(holding)
      );
    case 'wc':
      return 2 * holdings.length * rate;
    case 'div':
      return bestOf(grown, holding => cashFlowOf(player, holding) * rate);
    case 'dd':
      return 2 * drawValue(state);
    case 'ctrl':
      return bestOf(holdings, holding => P.MSTEP * saleBase(player, holding) * rate) / 2;
    case 'illiq':
      return 8 * rate;
    default:
      return 0;
  }
}

/** What a driver card in hand is taken to be worth. 顺势派 can never play 恶意收购. */
function driverWorth(state: GameState, index: number, cardId: string, known: Known): number {
  const card = cardOf(cardId);
  if (known && !known.has(cardId)) return drawValue(state);
  if (card.kind !== 'driver') return 0;
  const player = state.players[index];
  const later = RATES[Math.max(0, yearsLeft(state) - 1)];
  if (isReportType(card.type)) return REPORT_VALUE * later;
  if (card.type === 'raid') return hasSide(player, 'MOM') ? 0 : RAID_VALUE * later;
  const cost =
    driverCost(state, player, driverSpecOf(card.type).cost) * cashRate(state, index);
  const now = (effectOf(state, index, card.type) - cost) * IN_HAND;
  return Math.max(now, drawValue(state) * NO_USE_YET);
}

/** Driver cards the player can still play in the operate actions left to them. */
function playsLeft(state: GameState, index: number): number {
  const player = state.players[index];
  const { turn } = state;
  const each = driverLimit(player) + (hasReward(player, 'combo') ? COMBO_EXTRA : 0);
  const playing = state.phase === 'playing';
  const later = Math.max(0, yearsLeft(state) - (playing ? 1 : 0)) * each;
  if (!playing) return later;
  if (turn?.playerIndex === index && turn.slot === 'operate')
    return later + Math.max(0, each - turn.driversPlayed);
  const free =
    !player.usedSlots.includes('operate') && player.usedSlots.length < P.NACT;
  return later + (free ? each : 0);
}

/** What these driver cards are worth together: those there is no time to play hardly count. */
export function driverTotal(
  state: GameState,
  index: number,
  cardIds: string[],
  known: Known
): number {
  const plays = playsLeft(state, index);
  return cardIds
    .map(cardId => driverWorth(state, index, cardId, known))
    .sort((a, b) => b - a)
    .reduce((sum, value, at) => sum + value * (at < plays ? 1 : SURPLUS_SHARE), 0);
}

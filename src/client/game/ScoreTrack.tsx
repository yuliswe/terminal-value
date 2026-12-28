import { PLAYER_COLORS, signed } from '#src/client/game/labels';
import { Help } from '#src/client/help/Help';
import { cardName, companyOf } from '#src/game/cards';
import { DEBT_PENALTY, DILUTION_PENALTY } from '#src/game/constants';
import {
  currentCashFlow,
  marketMultiple,
  terminalMultiple,
} from '#src/game/rules';
import { scoreSeats } from '#src/game/scoring';
import type {
  GameView,
  Holding,
  Industry,
  ScoreLine,
  Seat,
} from '#src/game/types';

/** Tokens closer together than this share of the track would overlap. */
const TOKEN_GAP = 9;
const LEVEL_HEIGHT = 26;
const MIN_TRACK = 100;
const TRACK_STEP = 50;

/** Every player's score if the game ended now, in seat order. */
export function liveScores(game: GameView): ScoreLine[] {
  return scoreSeats(game.players, game.multiples);
}

/** 1 for the leader. Players on the same total share a place. */
export function placeOf(lines: ScoreLine[], playerIndex: number): number {
  const { total } = lines[playerIndex];
  return 1 + lines.filter(line => line.total > total).length;
}

/** The four rows of the score sheet as numbers; they add up to the total. */
export function scoreRows(line: ScoreLine): {
  cash: number;
  value: number;
  penalty: number;
  milestones: number;
} {
  return {
    cash: line.cash,
    value:
      line.companies.reduce((sum, item) => sum + item.value, 0) +
      line.crossHoldings,
    penalty: -(line.debt * DEBT_PENALTY + line.dilution * DILUTION_PENALTY),
    milestones: line.milestonePoints,
  };
}

/** The name of row two for this player: what their companies are scored by. */
export function valueRowName(seat: Seat): string {
  return seat.philosophies.valuation === 'market' ? '市场定价' : '终值';
}

/**
 * What a company counts for once it is past its first settlement: cash flow
 * times the terminal multiple, or times the industry multiple as it stands
 * now for a player who scores by market price.
 */
export function settledValue(args: {
  holding: Holding;
  seat: Seat;
  multiples: Record<Industry, number>;
}): { cashFlow: number; multiple: number; value: number } {
  const { holding, seat, multiples } = args;
  const cashFlow = currentCashFlow(holding, seat);
  const multiple =
    seat.philosophies.valuation === 'market'
      ? marketMultiple(companyOf(holding.cardId), multiples)
      : terminalMultiple(holding);
  return { cashFlow, multiple, value: Math.max(cashFlow, 0) * multiple };
}

/** A declining company loses cash flow at every settlement, so its value shrinks. */
export function declineNote(holding: Holding): string {
  const declining =
    companyOf(holding.cardId).stage === 'decline' && !holding.restructured;
  return declining ? '它是衰退期公司，每年结算现金流还会 −1。' : '';
}

function companyLine(company: ScoreLine['companies'][number]): string {
  const name = cardName(company.cardId);
  if (company.atCost)
    return `　${name}：今年新购，按付出的现金 ${company.value}`;
  if (company.cashFlow <= 0)
    return `　${name}：现金流 ${company.cashFlow}，记 0`;
  return `　${name}：现金流 ${company.cashFlow} × ${company.multiple} = ${company.value}`;
}

/** The four DCF rows behind one player's score, as lines for the rules modal. */
export function scoreDetail(game: GameView, line: ScoreLine): string[] {
  const player = game.players[line.playerIndex];
  const rows = scoreRows(line);
  return [
    `${player.name} 现在 ${line.total} 分：如果游戏此刻结束，就是这个数。`,
    `① 现金 ${line.cash}`,
    `② ${valueRowName(player)} ${rows.value}${line.companies.length ? '' : '（还没有公司）'}`,
    ...line.companies.map(companyLine),
    ...(line.crossHoldings > 0 ? [`　交叉持股 +${line.crossHoldings}`] : []),
    `③ 债务 ${line.debt} 个、稀释 ${line.dilution} 个：${signed(rows.penalty)}`,
    `④ 里程碑 +${line.milestonePoints}`,
    ...(player.philosophies.valuation
      ? []
      : ['还没翻定估值之道，先按内在价值派算。']),
  ];
}

/** One character per player; two when the first characters collide. */
function tokenLabels(names: string[]): string[] {
  const firsts = names.map(name => name.charAt(0));
  return names.map((name, index) => {
    const unique = firsts.filter(first => first === firsts[index]).length === 1;
    return unique ? firsts[index] : `${firsts[index]}${name.slice(-1)}`;
  });
}

function trackEnd(lines: ScoreLine[]): number {
  const top = Math.max(...lines.map(line => line.total));
  return Math.max(MIN_TRACK, Math.ceil((top + 1) / TRACK_STEP) * TRACK_STEP);
}

function tickStep(end: number): number {
  if (end <= 200) return 25;
  return end <= 400 ? 50 : 100;
}

/** Where each token sits along the track, in percent. */
function positions(lines: ScoreLine[], end: number): number[] {
  return lines.map(
    line => (Math.max(0, Math.min(end, line.total)) / end) * 100
  );
}

/** Tokens that would overlap move down a row, lowest score first. */
function tokenLevels(spots: number[]): number[] {
  const order = spots
    .map((_, index) => index)
    .sort((a, b) => spots[a] - spots[b]);
  const lastOnLevel: number[] = [];
  const levels = spots.map(() => 0);
  for (const index of order) {
    const free = lastOnLevel.findIndex(
      last => spots[index] - last >= TOKEN_GAP
    );
    const level = free < 0 ? lastOnLevel.length : free;
    lastOnLevel[level] = spots[index];
    levels[index] = level;
  }
  return levels;
}

function Rail({ game, lines }: { game: GameView; lines: ScoreLine[] }) {
  const end = trackEnd(lines);
  const step = tickStep(end);
  const spots = positions(lines, end);
  const levels = tokenLevels(spots);
  const labels = tokenLabels(game.players.map(player => player.name));
  const rows = Math.max(...levels) + 1;
  const ticks = Array.from(
    { length: end / step + 1 },
    (_, tick) => tick * step
  );

  return (
    <div className='rail'>
      <div className='rail-tokens' style={{ height: rows * LEVEL_HEIGHT }}>
        {lines.map(line => (
          <Help
            key={line.playerIndex}
            topic='scoreTrack'
            className={
              line.playerIndex === game.you ? 'rail-token you' : 'rail-token'
            }
            detail={scoreDetail(game, line)}
            style={{
              left: `${spots[line.playerIndex]}%`,
              top: levels[line.playerIndex] * LEVEL_HEIGHT,
              background: PLAYER_COLORS[line.playerIndex],
            }}
          >
            {labels[line.playerIndex]}
          </Help>
        ))}
      </div>
      <div className='rail-line' />
      <div className='rail-ticks'>
        {ticks.map(tick => (
          <span key={tick} style={{ left: `${(tick / end) * 100}%` }}>
            {tick}
          </span>
        ))}
      </div>
    </div>
  );
}

function Standings({ game, lines }: { game: GameView; lines: ScoreLine[] }) {
  const ranked = [...lines].sort((a, b) => b.total - a.total);
  return (
    <div className='standings'>
      {ranked.map(line => (
        <Help
          key={line.playerIndex}
          topic='scoreTrack'
          className={
            line.playerIndex === game.you ? 'standing you' : 'standing'
          }
          detail={scoreDetail(game, line)}
        >
          <span
            className='seat-dot'
            style={{ background: PLAYER_COLORS[line.playerIndex] }}
          />
          {placeOf(lines, line.playerIndex)}.{' '}
          {game.players[line.playerIndex].name} <b>{line.total}</b>
        </Help>
      ))}
    </div>
  );
}

/** Everyone's score if the game ended now, as tokens on one track. */
export function ScoreTrack({ game }: { game: GameView }) {
  const lines = liveScores(game);
  return (
    <div className='score-track'>
      <div className='score-track-head'>
        <Help topic='scoreTrack'>计分轨</Help>
        <span className='muted'>
          {game.result ? ' · 最终分数' : ' · 如果现在结束，每人的分数'}
        </span>
      </div>
      <Rail game={game} lines={lines} />
      <Standings game={game} lines={lines} />
    </div>
  );
}

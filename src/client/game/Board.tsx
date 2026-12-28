import { CardView } from '#src/client/game/Cards';
import { INDUSTRY_CLASS, signed } from '#src/client/game/labels';
import { ScoreTrack } from '#src/client/game/ScoreTrack';
import { Help } from '#src/client/help/Help';
import {
  BASELINE,
  INDUSTRIES,
  INDUSTRY_NAMES,
  MARKET_ROTATION,
  MAX_YEARS,
  MILESTONE_POINTS,
  MILESTONES_TO_END,
  MULTIPLE_MAX,
  MULTIPLE_MIN,
} from '#src/game/constants';
import { MACROS } from '#src/game/data/macros';
import { MILESTONES } from '#src/game/data/milestones';
import { milestoneSlots } from '#src/game/milestones';
import type { GameView } from '#src/game/types';

const MULTIPLES = Array.from(
  { length: MULTIPLE_MAX - MULTIPLE_MIN + 1 },
  (_, step) => MULTIPLE_MIN + step
);

function gapLine(gap: number): string {
  if (gap === 0) return '它正在基准上，今年的均值回归不会移动它。';
  return gap > 0
    ? '它比基准高，年末均值回归会让它 −1。'
    : '它比基准低，年末均值回归会让它 +1。';
}

function MultipleTrack({ game }: { game: GameView }) {
  return (
    <div className='track'>
      {INDUSTRIES.map(industry => (
        <Help
          topic='multiple'
          className='track-row'
          key={industry}
          detail={[
            `${INDUSTRY_NAMES[industry]}现在的行业倍数是 ×${game.multiples[industry]}，基准是 ×${BASELINE[industry]}。`,
            game.trigger === null
              ? gapLine(game.multiples[industry] - BASELINE[industry])
              : '终局已触发，倍数不再变动。',
          ]}
        >
          <span className={`track-name ${INDUSTRY_CLASS[industry]}`}>
            {INDUSTRY_NAMES[industry]}
          </span>
          {MULTIPLES.map(multiple => {
            const classes = [
              'track-cell',
              multiple === game.multiples[industry] && 'here',
              multiple === BASELINE[industry] && 'base',
            ];
            return (
              <span
                key={multiple}
                className={classes.filter(Boolean).join(' ')}
              >
                {multiple}
              </span>
            );
          })}
        </Help>
      ))}
      <div className='muted small-text'>
        <Help topic='multiple'>行业倍数</Help>
        ：深色是当前倍数，下划线是基准。收购 +1，出售 −1。
        {game.trigger !== null && ' 终局已触发，倍数不再变动。'}
      </div>
    </div>
  );
}

function MacroCard({ game }: { game: GameView }) {
  const spec = MACROS[game.macro];
  const changes = INDUSTRIES.filter(industry => spec.multiples[industry]).map(
    industry =>
      `${INDUSTRY_NAMES[industry]} ${signed(spec.multiples[industry]!)}`
  );
  return (
    <div className='macro'>
      <div className='macro-head'>
        <Help
          topic='macro'
          detail={[
            `今年是「${spec.name}」（${spec.english}）。`,
            ...(spec.structural
              ? ['这是一张结构性变化牌：它放下的标记是永久的。']
              : []),
          ]}
        >
          今年的宏观牌{spec.structural ? ' · 结构性变化' : ''}
        </Help>
      </div>
      <strong>{spec.name}</strong>
      <div>行业倍数：{changes.length ? changes.join('，') : '不变'}</div>
      <div>{spec.text}</div>
      <div className='small-text'>
        <Help topic='settlement' className='muted'>
          年末结算第 2 步才生效
        </Help>
      </div>
    </div>
  );
}

function slotLine(taken: number, slots: number): string {
  return taken >= slots
    ? '位置已经放满，不能再放。'
    : `下一个放上去的人得 ${MILESTONE_POINTS[taken]} 分。`;
}

function Milestones({ game }: { game: GameView }) {
  const slots = milestoneSlots(game.players.length);
  return (
    <div className='milestones'>
      {game.milestones.map(id => {
        const claimers = game.claims[id] ?? [];
        return (
          <div className='milestone' key={id}>
            <Help
              topic='milestone'
              detail={[
                `「${MILESTONES[id].name}」：${MILESTONES[id].text}`,
                slotLine(claimers.length, slots),
              ]}
            >
              <strong>{MILESTONES[id].name}</strong>
            </Help>
            <div className='small-text'>{MILESTONES[id].text}</div>
            <div className='slots'>
              {MILESTONE_POINTS.slice(0, slots).map((points, slot) => (
                <span
                  key={points}
                  className={
                    claimers[slot] !== undefined ? 'slot taken' : 'slot'
                  }
                >
                  {claimers[slot] !== undefined
                    ? game.players[claimers[slot]].name
                    : `${points} 分`}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Board({
  game,
  onTakeMarket,
}: {
  game: GameView;
  onTakeMarket?: (marketIndex: number) => void;
}) {
  return (
    <section className='board'>
      <ScoreTrack game={game} />
      <div className='board-top'>
        <div className='year'>
          <div>
            <Help
              topic='year'
              className='muted'
              detail={[`现在是第 ${game.year} 年，一局最多 ${MAX_YEARS} 年。`]}
            >
              年份
            </Help>
          </div>
          <strong>
            {game.year} / {MAX_YEARS}
          </strong>
          <div className='small-text'>
            <Help
              topic='deck'
              className='muted'
              detail={[
                `牌库还有 ${game.deckCount} 张，弃牌堆有 ${game.discardCount} 张。`,
              ]}
            >
              <span data-anchor='deck'>牌库 {game.deckCount}</span> ·{' '}
              <span data-anchor='discard'>弃牌 {game.discardCount}</span>
            </Help>
          </div>
          {game.phase === 'settlement' && (
            <Help topic='settlement' className='chip turn'>
              财年结算中
            </Help>
          )}
        </div>
        <MultipleTrack game={game} />
        <MacroCard game={game} />
      </div>
      <h3>
        <Help topic='milestone'>里程碑</Help> ·{' '}
        <Help topic='endgame'>第 {MILESTONES_TO_END} 个标记触发终局</Help>
      </h3>
      <Milestones game={game} />
      <h3>
        <Help topic='market'>公开市场</Help> · 调研可以拿走，年末弃掉最左边{' '}
        {MARKET_ROTATION} 张
      </h3>
      <div className='cards'>
        {game.market.map((cardId, marketIndex) =>
          cardId ? (
            <CardView
              key={cardId}
              cardId={cardId}
              multiples={game.multiples}
              onClick={onTakeMarket && (() => onTakeMarket(marketIndex))}
            />
          ) : (
            <div className='card empty' key={`empty-${marketIndex}`} />
          )
        )}
      </div>
    </section>
  );
}

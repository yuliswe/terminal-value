import { CardView } from '#src/client/game/Cards';
import { INDUSTRY_CLASS, signed } from '#src/client/game/labels';
import {
  BASELINE,
  INDUSTRIES,
  INDUSTRY_NAMES,
  MAX_YEARS,
  MILESTONE_POINTS,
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

function MultipleTrack({ game }: { game: GameView }) {
  return (
    <div className='track'>
      {INDUSTRIES.map(industry => (
        <div className='track-row' key={industry}>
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
        </div>
      ))}
      <div className='muted small-text'>
        加粗是当前倍数，下划线是基准。收购 +1，出售 −1。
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
        今年的宏观牌{spec.structural ? ' · 结构性变化' : ''}
      </div>
      <strong>{spec.name}</strong>
      <div>行业倍数：{changes.length ? changes.join('，') : '不变'}</div>
      <div>{spec.text}</div>
      <div className='muted small-text'>年末结算第 2 步才生效</div>
    </div>
  );
}

function Milestones({ game }: { game: GameView }) {
  const slots = milestoneSlots(game.players.length);
  return (
    <div className='milestones'>
      {game.milestones.map(id => {
        const claimers = game.claims[id] ?? [];
        return (
          <div className='milestone' key={id}>
            <strong>{MILESTONES[id].name}</strong>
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
      <div className='board-top'>
        <div className='year'>
          <div className='muted'>年份</div>
          <strong>
            {game.year} / {MAX_YEARS}
          </strong>
          <div className='muted small-text'>
            牌库 {game.deckCount} · 弃牌 {game.discardCount}
          </div>
          {game.phase === 'settlement' && (
            <span className='chip turn'>财年结算中</span>
          )}
        </div>
        <MultipleTrack game={game} />
        <MacroCard game={game} />
      </div>
      <h3>里程碑 · 第 5 个标记触发终局</h3>
      <Milestones game={game} />
      <h3>公开市场 · 调研可以拿走，年末弃掉最左边 2 张</h3>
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

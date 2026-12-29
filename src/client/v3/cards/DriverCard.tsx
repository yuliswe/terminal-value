import type { ReactNode } from 'react';
import { Help } from '#src/client/help/Help';
import { driverSpecOf } from '#src/v3/cards';
import { driverCost } from '#src/v3/rules';
import type { DriverCard as Card, DriverType } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

const WHEN: Partial<Record<DriverType, string>> = {
  ctrl: '出售时打出',
  illiq: '收购时打出',
  raid: '收购时打出',
};

export function DriverCard({
  game,
  card,
  children,
}: {
  game: GameView;
  card: Card;
  children?: ReactNode;
}) {
  const spec = driverSpecOf(card.type);
  const viewer = game.you === null ? null : game.players[game.you];
  const cost = viewer ? driverCost(viewer, spec.cost) : spec.cost;
  return (
    <div className='card driver-card' data-card-id={card.id}>
      <div className='card-head driver'>
        <Help topic='driver' detail={[`${spec.name}（${spec.english}）`]}>
          驱动牌
        </Help>
        <Help topic='driver' className='stage'>
          {WHEN[card.type] ?? '经营时打出'}
        </Help>
      </div>
      <div className='card-body'>
        <div className='card-title'>
          <strong>{spec.name}</strong>
          <Help
            topic='driverCost'
            className='cost'
            detail={[
              cost === spec.cost
                ? `打出「${spec.name}」要付 ${cost} 现金。`
                : `牌面费用 ${spec.cost}，算上你的理念和技能，付 ${cost}。`,
            ]}
          >
            {cost}
          </Help>
        </div>
        <div className='driver-text'>{spec.text}</div>
        {children}
      </div>
    </div>
  );
}

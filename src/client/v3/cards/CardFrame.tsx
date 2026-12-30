import type { ReactNode } from 'react';
import { classes } from '#src/client/v3/labels';
import { type Picking, usePicking } from '#src/client/v3/select/PickContext';

/** Covers a card that can be chosen, so a tap anywhere on it chooses it or lets it go. */
function PickCover({
  cardId,
  name,
  picking,
}: {
  cardId: string;
  name: string;
  picking: Picking;
}) {
  const chosen = picking.lookOf(cardId) === 'chosen';
  return (
    <button
      type='button'
      className='pick-cover'
      aria-pressed={chosen}
      aria-label={chosen ? `取消选择${name}` : `选择${name}`}
      onClick={() => picking.toggle(cardId)}
    >
      {chosen && (
        <svg viewBox='0 0 24 24' width='64' height='64' aria-hidden='true'>
          <path d='M4 12.5l5.5 5.5L20 6.5' />
        </svg>
      )}
    </button>
  );
}

/** Covers a card that cannot be chosen: pointing at it or tapping it says why. */
function WhyNotCover({
  cardId,
  name,
  picking,
}: {
  cardId: string;
  name: string;
  picking: Picking;
}) {
  if (!picking.whyNot) return null;
  return (
    <button
      type='button'
      className='pick-cover why-not'
      title={picking.whyNot(cardId)}
      aria-label={`为什么不能选${name}`}
      onClick={() => picking.refuse?.(cardId)}
    />
  );
}

/**
 * The outside every card shares: always 172 by 255, a coloured band and a body. While
 * cards are being chosen, what is on it only shows; the whole card is one thing to tap.
 */
export function CardFrame({
  className,
  cardId,
  name,
  still,
  band,
  children,
}: {
  className: string;
  cardId: string;
  name: string;
  /** A second picture of a card that lies elsewhere too; it takes no part in animations. */
  still?: boolean;
  band: ReactNode;
  children?: ReactNode;
}) {
  const picking = usePicking();
  const look = picking?.lookOf(cardId);
  return (
    <div
      className={classes('card', className, look && `pick-${look}`)}
      data-card-id={still ? undefined : cardId}
    >
      <div className='card-face' inert={picking !== null}>
        {band}
        <div className='card-body'>{children}</div>
      </div>
      {picking && look !== 'dim' && (
        <PickCover cardId={cardId} name={name} picking={picking} />
      )}
      {picking && look === 'dim' && (
        <WhyNotCover cardId={cardId} name={name} picking={picking} />
      )}
    </div>
  );
}

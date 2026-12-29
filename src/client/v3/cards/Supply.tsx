import { Help } from '#src/client/help/Help';
import { needDetail, type Owned } from '#src/client/v3/cards/companyDetail';
import { PLAYER_COLORS } from '#src/client/v3/labels';
import { needStates, orderWith } from '#src/client/v3/table';
import { ELEMENT_NAME } from '#src/v3/data/names';
import type { CompanyCard, Element } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

const SOURCE_NAMES = { own: '自', order: '购', missing: '缺' } as const;

function names(elements: Element[]): string {
  return elements.map(element => ELEMENT_NAME[element]).join('、');
}

function PrintedNeeds({ card }: { card: CompanyCard }) {
  return (
    <Help
      topic='supply'
      className='elements'
      detail={[`它需要：${names(card.needs)}。`]}
    >
      <small>需要</small>
      {card.needs.map(need => (
        <span key={need} className='element need'>
          {ELEMENT_NAME[need]}
        </span>
      ))}
    </Help>
  );
}

/** What the company needs and, on the table, where each need comes from. */
export function Needs({
  game,
  card,
  owned,
}: {
  game: GameView;
  card: CompanyCard;
  owned?: Owned;
}) {
  if (card.needs.length === 0)
    return (
      <Help topic='supply' className='elements muted'>
        <small>没有需要，技能一直生效</small>
      </Help>
    );
  if (!owned) return <PrintedNeeds card={card} />;
  const states = needStates(game, owned.seat, owned.holding);
  return (
    <Help topic='supply' className='elements' detail={needDetail(states)}>
      <small>需要</small>
      {states.map(({ need, source }) => (
        <span key={need} className={`element need ${source}`}>
          {ELEMENT_NAME[need]}·{SOURCE_NAMES[source]}
        </span>
      ))}
    </Help>
  );
}

/** What the company supplies, and the order marker lying on it if there is one. */
export function Provides({
  game,
  card,
}: {
  game: GameView;
  card: CompanyCard;
}) {
  if (card.provides.length === 0) return null;
  const order = orderWith(game, card.id);
  const customer = order && game.players[order.playerIndex].name;
  return (
    <Help
      topic={order ? 'order' : 'supply'}
      className='elements'
      detail={[
        `它提供：${names(card.provides)}。`,
        ...(order
          ? [
              `${customer}的${order.customer}在向它外购${ELEMENT_NAME[order.need]}，它不能再接别的订单。`,
            ]
          : []),
      ]}
    >
      <small>提供</small>
      {card.provides.map(element => (
        <span key={element} className='element give'>
          {ELEMENT_NAME[element]}
        </span>
      ))}
      {order && (
        <span
          className='element order-marker'
          style={{ background: PLAYER_COLORS[order.playerIndex] }}
        >
          {customer}的订单
        </span>
      )}
    </Help>
  );
}

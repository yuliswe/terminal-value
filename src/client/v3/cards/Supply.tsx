import { Help } from '#src/client/help/Help';
import { ResourceTag } from '#src/client/ResourceTag';
import { needDetail, type Owned } from '#src/client/v3/cards/companyDetail';
import { needStates } from '#src/client/v3/table';
import { ELEMENT_NAME } from '#src/v3/data/names';
import type { CompanyCard, Element } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

function names(elements: Element[]): string {
  return elements.map(element => ELEMENT_NAME[element]).join('、');
}

/**
 * What the company needs. Only a company on the table can have a need supplied; the popup
 * says by whom.
 */
export function Needs({
  game,
  card,
  owned,
}: {
  game: GameView;
  card: CompanyCard;
  owned?: Owned;
}) {
  if (card.needs.length === 0) return null;
  const states = owned && needStates(game, owned.seat, owned.holding);
  const met = (need: Element): boolean =>
    states?.find(state => state.need === need)?.source !== 'missing';
  return (
    <Help
      topic='supply'
      className='needs'
      detail={states ? needDetail(states) : [`它需要：${names(card.needs)}。`]}
    >
      {card.needs.map(need => (
        <ResourceTag
          key={need}
          element={need}
          look={states && met(need) ? 'met' : 'missing'}
        />
      ))}
    </Help>
  );
}

/** What the company supplies, on its colour band. */
export function Provides({ card }: { card: CompanyCard }) {
  if (card.provides.length === 0) return null;
  return (
    <Help
      topic='supply'
      className='gives'
      detail={[`它提供：${names(card.provides)}。`]}
    >
      {card.provides.map(element => (
        <ResourceTag key={element} element={element} look='give' />
      ))}
    </Help>
  );
}

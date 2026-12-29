import { Help } from '#src/client/help/Help';
import { ResourceTag } from '#src/client/ResourceTag';
import { giveAbout, needAbout } from '#src/client/v3/cards/companyAbout';
import type { Owned } from '#src/client/v3/cards/companyDetail';
import { needStates } from '#src/client/v3/table';
import type { CompanyCard, Element } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

/**
 * What the company needs. Only a company on the table can have a need supplied; the popup
 * of each says by whom.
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
    <div className='needs'>
      {card.needs.map(need => (
        <Help
          key={need}
          topic='supply'
          about={needAbout(game, card, need, owned)}
        >
          <ResourceTag
            element={need}
            look={states && met(need) ? 'met' : 'missing'}
          />
        </Help>
      ))}
    </div>
  );
}

/** What the company supplies, on its colour band. */
export function Provides({ card }: { card: CompanyCard }) {
  if (card.provides.length === 0) return null;
  return (
    <div className='gives'>
      {card.provides.map(element => (
        <Help key={element} topic='supply' about={giveAbout(card, element)}>
          <ResourceTag element={element} look='give' />
        </Help>
      ))}
    </div>
  );
}

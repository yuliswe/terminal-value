import { useState } from 'react';
import { Help, HelpMark } from '#src/client/help/Help';
import type { FormProps } from '#src/client/v3/actions/form';
import { classes } from '#src/client/v3/labels';
import { type OptionOf, optionsOf } from '#src/client/v3/options';
import { dilutionCost } from '#src/client/v3/table';
import { pillMarkersFor, pillStep } from '#src/v3/acquire';
import { companyOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { cashFlowOf, findHolding, terminalValue } from '#src/v3/rules';
import type { Holding } from '#src/v3/types';
import type { PlayerView } from '#src/v3/view';

type Offer = OptionOf<'hostile'>;
type Target = { owner: PlayerView; holding: Holding };

/** The offers that force one, two or three pill markers, for the company they are on. */
function byTarget(options: Offer[]): Offer[][] {
  const groups = new Map<string, Offer[]>();
  for (const option of options)
    groups.set(option.cardId, [...(groups.get(option.cardId) ?? []), option]);
  return [...groups.values()];
}

/** What the owner gives up by refusing an offer of this size. */
function refusalCost(
  { game }: FormProps,
  { owner, holding }: Target,
  offer: number
): string {
  const markers = pillMarkersFor(game, owner, holding, offer);
  const lost = dilutionCost(game, owner, holding, { pillMarkers: markers });
  return `放 ${markers} 个毒丸标记，终局少 ${lost} 分`;
}

/** One button for each number of pill markers the bidder can afford to force. */
function Levels({
  form,
  target,
  options,
  offer,
  onChoose,
}: {
  form: FormProps;
  target: Target;
  options: Offer[];
  offer: number;
  onChoose: (offer: number) => void;
}) {
  const markers = (amount: number): number =>
    pillMarkersFor(form.game, target.owner, target.holding, amount);
  return (
    <div className='offer-levels'>
      {options.map(option => (
        <button
          key={option.offer}
          className={classes(
            'small',
            markers(option.offer) === markers(offer) && 'chosen'
          )}
          onClick={() => onChoose(option.offer)}
        >
          报 {option.offer}：对方拒绝要{refusalCost(form, target, option.offer)}
        </button>
      ))}
    </div>
  );
}

function TargetNote({ game, target }: { game: FormProps['game']; target: Target }) {
  const { owner, holding } = target;
  return (
    <span className='row-note'>
      现金流 {cashFlowOf(owner, holding)}，在对方手里终局值{' '}
      {terminalValue(game, owner, holding).value} 分。每多报{' '}
      {pillStep(owner, holding)}，对方拒绝就多放 1 个毒丸标记，最多{' '}
      {P.PILL_MAX} 个
    </span>
  );
}

function OfferRow({ options, ...form }: FormProps & { options: Offer[] }) {
  // The first option is the lowest offer the rules allow; the server checks the final one.
  const [least] = options;
  const [offer, setOffer] = useState(least.offer);
  const { game, me, send } = form;
  const owner = game.players[least.owner];
  const holding = findHolding(owner, least.cardId);
  if (!holding) return null;
  const target = { owner, holding };
  const { name } = companyOf(least.cardId);
  const { cash } = game.players[me];
  const valid =
    Number.isInteger(offer) && offer >= least.offer && offer <= cash;
  return (
    <div className='form-row'>
      <span className='row-name'>
        <strong>{name}</strong>{' '}
        <span className='muted'>{owner.name} 的公司</span>
        <TargetNote game={game} target={target} />
      </span>
      <Levels
        form={form}
        target={target}
        options={options}
        offer={offer}
        onChoose={setOffer}
      />
      <label className='check'>
        报价（最低 {least.offer}）
        <input
          type='number'
          className='amount'
          value={offer}
          min={least.offer}
          max={cash}
          onChange={event => setOffer(Number(event.target.value))}
        />
      </label>
      <button
        disabled={!valid}
        onClick={() =>
          send(
            { ...least, offer },
            `打出「恶意收购」，出价 ${offer} 收购${owner.name}的「${name}」。对方拒绝要${refusalCost(form, target, offer)}`
          )
        }
      >
        出价 {offer}
      </button>
    </div>
  );
}

/** The other use of the acquire action: a 恶意收购 card and a bid for someone's company. */
export function HostileOffers(props: FormProps) {
  const options = optionsOf(props.game, 'hostile');
  if (options.length === 0) return null;
  return (
    <>
      <h4 className='sub-head'>
        或者打出「<Help topic='hostile'>恶意收购</Help>
        」，向别人的成熟期、衰退期公司报价 <HelpMark topic='hostile' />
      </h4>
      {byTarget(options).map(offers => (
        <OfferRow key={offers[0].cardId} {...props} options={offers} />
      ))}
    </>
  );
}

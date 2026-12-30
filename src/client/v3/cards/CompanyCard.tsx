import { Help } from '#src/client/help/Help';
import {
  acquireAbout,
  baseAbout,
  linkAbout,
  buyAbout,
  listedAbout,
  cashFlowAbout,
  industryAbout,
  liquidationAbout,
  riskAbout,
  skillAbout,
  stageAbout,
  stripAbout,
  terminalAbout,
  unicornAbout,
} from '#src/client/v3/cards/companyAbout';
import { type Owned, skillSpent } from '#src/client/v3/cards/companyDetail';
import { CardFrame } from '#src/client/v3/cards/CardFrame';
import { GrowthTrack, ReinvestCost } from '#src/client/v3/cards/GrowthTrack';
import { Markers } from '#src/client/v3/cards/Markers';
import { Needs, Provides } from '#src/client/v3/cards/Supply';
import {
  classes,
  FLAGSHIP_LABEL,
  INDUSTRY_CLASS,
  MULTIPLES,
  plain,
  SKILL_KINDS,
} from '#src/client/v3/labels';
import { companyOf } from '#src/v3/cards';
import { ACQUIRE_EFFECTS, INDUSTRY_NAME, STAGE_NAME } from '#src/v3/data/names';
import { newHolding } from '#src/v3/holding';
import { founderPrice } from '#src/v3/setup';
import {
  cashFlowOf,
  liquidationValue,
  purchasePrice,
  riskOf,
  skillActive,
  stageOf,
  terminalValue,
} from '#src/v3/rules';
import type { CompanyCard as Card, Holding, Seat } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

type PartProps = { game: GameView; card: Card; owned?: Owned };

/** The stage, and next to it the printed one while the company has grown out of it. */
function Stage({ card, owned }: Omit<PartProps, 'game'>) {
  const now = owned ? stageOf(owned.holding) : card.stage;
  const printed = STAGE_NAME[card.stage];
  const grown = now !== card.stage;
  const text = grown ? `${printed} → ${STAGE_NAME[now]}期` : `${printed}期`;
  return (
    <Help
      topic={card.flagship ? 'flagship' : 'stage'}
      className='stage'
      about={stageAbout(card, owned)}
    >
      {card.flagship ? FLAGSHIP_LABEL : text}
    </Help>
  );
}

function Band({ game, card, owned }: PartProps) {
  return (
    <div className={`card-band ${INDUSTRY_CLASS[card.industry]}`}>
      <Help topic='industry' about={industryAbout(game, card)}>
        {INDUSTRY_NAME[card.industry]}
      </Help>
      <Provides card={card} />
      {card.unicorn && (
        <Help topic='unicorn' about={unicornAbout(card)}>
          独角兽
        </Help>
      )}
      <Stage card={card} owned={owned} />
    </div>
  );
}

function NameRow({ game, card, owned }: PartProps) {
  const flow = owned ? cashFlowOf(owned.seat, owned.holding) : card.cashFlow;
  return (
    <div className={classes('card-name', card.needs.length >= 3 && 'tight')}>
      <strong>{card.name}</strong>
      <Needs game={game} card={card} owned={owned} />
      <Help
        topic='cashFlow'
        className={classes('flow', flow < 0 && 'loss')}
        about={cashFlowAbout(game, card, owned)}
      >
        {plain(flow)}
      </Help>
    </div>
  );
}

function PriceStrip({ game, card, owned }: PartProps) {
  return (
    <Help
      topic='price'
      className='strip'
      about={stripAbout(game, card, owned)}
    >
      {MULTIPLES.map(multiple => (
        <span
          key={multiple}
          className={multiple === game.multiples[card.industry] ? 'now' : ''}
        >
          <small>×{multiple}</small>
          <b>{card.priceBase * multiple}</b>
        </span>
      ))}
    </Help>
  );
}

/** What the card costs this buyer now, made up step by step in its popup. */
function BuyPrice({
  game,
  card,
  buyer,
  atPremium,
}: {
  game: GameView;
  card: Card;
  buyer: number;
  atPremium?: boolean;
}) {
  const seat = game.players[buyer];
  const text = `${buyer === game.you ? '' : '他的'}收购价 ${purchasePrice(game, seat, card, false, atPremium)}`;
  return (
    <Help
      topic='price'
      className='money'
      about={buyAbout(game, card, seat, text, atPremium)}
    >
      {text}
    </Help>
  );
}

/** The price without any discount or skill, for a purchase that allows none. */
function ListedPrice({ game, card }: { game: GameView; card: Card }) {
  const text = `收购价 ${founderPrice(game, card.id)}`;
  return (
    <Help topic='price' className='money' about={listedAbout(game, card, text)}>
      {text}
    </Help>
  );
}

function ValueNow({ game, owned }: { game: GameView; owned: Owned }) {
  const { value } = terminalValue(game, owned.seat, owned.holding);
  const text = `当前终值 ${value}`;
  return (
    <Help
      topic='risk'
      className='money'
      about={terminalAbout(game, owned, text)}
    >
      {text}
    </Help>
  );
}

function RiskLine({
  game,
  card,
  owned,
  buyer,
  listed,
  atPremium,
}: PartProps & {
  buyer: number | null;
  listed?: boolean;
  atPremium?: boolean;
}) {
  const risk = owned ? riskOf(owned.seat, owned.holding) : card.risk;
  return (
    <div className='card-line'>
      <span>
        <Help topic='risk' about={riskAbout(game, card, owned)}>
          风险
        </Help>{' '}
        <b>{risk}</b>
      </span>
      {owned && <ValueNow game={game} owned={owned} />}
      {listed && <ListedPrice game={game} card={card} />}
      {!owned && !listed && buyer !== null && (
        <BuyPrice
          game={game}
          card={card}
          buyer={buyer}
          atPremium={atPremium}
        />
      )}
    </div>
  );
}

/** The growth cells, and to their right what the next one costs. */
function GrowthLine({ game, card, owned }: PartProps) {
  if (card.steps1 === 0) return null;
  return (
    <div className='card-line growth-line'>
      <GrowthTrack card={card} owned={owned} />
      <ReinvestCost game={game} card={card} owned={owned} />
    </div>
  );
}

/** What buying the card sets off, drawn like the skill under it. */
function AcquireEffect({ card }: Pick<PartProps, 'card'>) {
  if (!card.acquire) return null;
  const effect = ACQUIRE_EFFECTS[card.acquire];
  return (
    <Help
      topic='acquireEffect'
      className='card-skill acquire'
      about={acquireAbout(card)}
    >
      <span>
        <span className='skill-kind acquire'>收购时</span> <b>{effect.name}</b>{' '}
        {effect.text}
      </span>
    </Help>
  );
}

/**
 * Whether the skill works: for a company on the table as it stands; for a card in hand as
 * it would stand right after its holder bought it, with no order placed yet.
 */
function skillWorks(card: Card, owned?: Owned, holder?: Seat): boolean {
  if (owned) return skillActive(owned.seat, owned.holding);
  return !holder || skillActive(holder, newHolding(card.id));
}

/** The skill at the foot of the card; on a flagship its link stands there. */
function Skill({
  card,
  owned,
  holder,
}: Omit<PartProps, 'game'> & { holder?: Seat }) {
  const active = skillWorks(card, owned, holder);
  const spent = owned !== undefined && skillSpent(owned) !== null;
  return (
    <Help
      topic={card.flagship ? 'flagship' : 'skill'}
      className={classes(
        'card-skill',
        card.flagship && 'flagship-link',
        spent ? 'spent' : !active && 'off'
      )}
      about={card.flagship ? linkAbout(card) : skillAbout(card, owned)}
    >
      <span>
        <span className={classes('skill-kind', card.skillType)}>
          {SKILL_KINDS[card.skillType]}
        </span>{' '}
        <b>{card.skillName}</b> {card.skillText}
      </span>
    </Help>
  );
}

function CardFoot({ card, owned }: Omit<PartProps, 'game'>) {
  return (
    <div className='card-foot'>
      <Help topic='liquidation' about={liquidationAbout(card, owned)}>
        清算{' '}
        {owned ? liquidationValue(owned.seat, owned.holding) : card.liquidation}
      </Help>
      <Help topic='priceBase' about={baseAbout(card, owned)}>
        定价基数 {card.priceBase}
      </Help>
    </div>
  );
}

/**
 * A company card. In the market and in hand it shows what is printed; with a holding it
 * shows the live numbers and the markers lying on it.
 */
export function CompanyCard({
  game,
  cardId,
  holding,
  playerIndex,
  buyer = game.you,
  listed,
  atPremium,
  still,
  inHand,
}: {
  game: GameView;
  cardId: string;
  holding?: Holding;
  /** Whose company it is, when it is one. */
  playerIndex?: number;
  /** Whose price a card that can be bought shows; the viewer's unless said otherwise. */
  buyer?: number | null;
  /** Shows what it costs with no discount and no skill, whoever buys it. */
  listed?: boolean;
  /** Shows what it costs bought straight from the company section. */
  atPremium?: boolean;
  /** A second picture of a card that lies elsewhere too; it takes no part in animations. */
  still?: boolean;
  /** The card is in the viewer's hand: its skill is drawn as it would work once bought. */
  inHand?: boolean;
}) {
  const card = companyOf(cardId);
  const owned =
    holding && playerIndex !== undefined
      ? { holding, seat: game.players[playerIndex], playerIndex }
      : undefined;
  return (
    <CardFrame
      className='company'
      cardId={cardId}
      name={card.name}
      still={still}
      band={<Band game={game} card={card} owned={owned} />}
    >
      <NameRow game={game} card={card} owned={owned} />
      {owned && <Markers game={game} owned={owned} />}
      <PriceStrip game={game} card={card} owned={owned} />
      <RiskLine
        game={game}
        card={card}
        owned={owned}
        buyer={buyer}
        listed={listed}
        atPremium={atPremium}
      />
      <GrowthLine game={game} card={card} owned={owned} />
      <AcquireEffect card={card} />
      <Skill
        card={card}
        owned={owned}
        holder={inHand && buyer !== null ? game.players[buyer] : undefined}
      />
      <CardFoot card={card} owned={owned} />
    </CardFrame>
  );
}

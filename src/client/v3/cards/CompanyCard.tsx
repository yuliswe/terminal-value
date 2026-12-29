import { Help } from '#src/client/help/Help';
import {
  baseDetail,
  cashFlowDetail,
  heldLines,
  liquidationDetail,
  type Owned,
  purchaseDetail,
  riskDetail,
  skillDetail,
  stripDetail,
  terminalDetail,
} from '#src/client/v3/cards/companyDetail';
import { CardFrame } from '#src/client/v3/cards/CardFrame';
import { GrowthTrack, ReinvestCost } from '#src/client/v3/cards/GrowthTrack';
import { Markers } from '#src/client/v3/cards/Markers';
import { Needs, Provides } from '#src/client/v3/cards/Supply';
import {
  classes,
  INDUSTRY_CLASS,
  MULTIPLES,
  plain,
  SKILL_KINDS,
} from '#src/client/v3/labels';
import { companyOf } from '#src/v3/cards';
import { ACQUIRE_EFFECTS, INDUSTRY_NAME, STAGE_NAME } from '#src/v3/data/names';
import {
  cashFlowOf,
  liquidationValue,
  purchasePrice,
  riskOf,
  skillActive,
  stageOf,
  terminalValue,
} from '#src/v3/rules';
import type { CompanyCard as Card, Holding } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

type PartProps = { game: GameView; card: Card; owned?: Owned };

/** The stage, and next to it the printed one while the company has grown out of it. */
function Stage({ card, owned }: Omit<PartProps, 'game'>) {
  const now = owned ? stageOf(owned.holding) : card.stage;
  const printed = STAGE_NAME[card.stage];
  const grown = now !== card.stage;
  return (
    <Help
      topic='stage'
      className='stage'
      detail={[
        grown
          ? `牌面是${printed}期，已经养到${STAGE_NAME[now]}期。`
          : `这家公司是${printed}期。`,
        ...(owned ? heldLines(owned) : []),
      ]}
    >
      {grown ? `${printed} → ${STAGE_NAME[now]}期` : `${printed}期`}
    </Help>
  );
}

function Band({ game, card, owned }: PartProps) {
  const industry = INDUSTRY_NAME[card.industry];
  return (
    <div className={`card-band ${INDUSTRY_CLASS[card.industry]}`}>
      <Help
        topic='industry'
        detail={[
          `这家公司属于${industry}业。${industry}现在的行业倍数是 ×${game.multiples[card.industry]}，基准是 ×${game.bases[card.industry]}。`,
        ]}
      >
        {industry}
      </Help>
      <Provides card={card} />
      {card.unicorn && <Help topic='unicorn'>独角兽</Help>}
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
        detail={cashFlowDetail(game, card, owned)}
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
      detail={stripDetail(game, card, owned)}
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
}: {
  game: GameView;
  card: Card;
  buyer: number;
}) {
  const seat = game.players[buyer];
  const text = `${buyer === game.you ? '你' : '他'}买付 ${purchasePrice(game, seat, card)}`;
  return (
    <Help
      topic='price'
      className='money'
      title={text}
      detail={purchaseDetail(game, card, seat)}
    >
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
      title={text}
      detail={terminalDetail(game, owned)}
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
}: PartProps & { buyer: number | null }) {
  const risk = owned ? riskOf(owned.seat, owned.holding) : card.risk;
  return (
    <div className='card-line'>
      <span>
        <Help topic='risk' title='风险' detail={riskDetail(game, card, owned)}>
          风险
        </Help>{' '}
        <b>{risk}</b>
      </span>
      {owned && <ValueNow game={game} owned={owned} />}
      {!owned && buyer !== null && (
        <BuyPrice game={game} card={card} buyer={buyer} />
      )}
    </div>
  );
}

function AcquireLine({ game, card, owned }: PartProps) {
  const effect = ACQUIRE_EFFECTS[card.acquire];
  return (
    <div className='card-line'>
      <span>
        收购时{' '}
        <Help
          topic='acquireEffect'
          className='effect'
          title={`收购时 · ${effect.name}`}
          detail={[effect.text]}
        >
          {effect.name}
        </Help>
      </span>
      <ReinvestCost game={game} card={card} owned={owned} />
    </div>
  );
}

function Skill({ card, owned }: Omit<PartProps, 'game'>) {
  const active = !owned || skillActive(owned.seat, owned.holding);
  return (
    <Help
      topic='skill'
      className={classes('card-skill', !active && 'off')}
      detail={skillDetail(card, owned)}
    >
      <span>
        <span className='skill-kind'>{SKILL_KINDS[card.skillType]}</span>{' '}
        <b>{card.skillName}</b> {card.skillText}
      </span>
    </Help>
  );
}

function CardFoot({ card, owned }: Omit<PartProps, 'game'>) {
  return (
    <div className='card-foot'>
      <Help topic='liquidation' detail={liquidationDetail(card, owned)}>
        清算{' '}
        {owned ? liquidationValue(owned.seat, owned.holding) : card.liquidation}
      </Help>
      <Help topic='priceBase' detail={baseDetail(card, owned)}>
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
  still,
}: {
  game: GameView;
  cardId: string;
  holding?: Holding;
  /** Whose company it is, when it is one. */
  playerIndex?: number;
  /** Whose price a card that can be bought shows; the viewer's unless said otherwise. */
  buyer?: number | null;
  /** A second picture of a card that lies elsewhere too; it takes no part in animations. */
  still?: boolean;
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
      <RiskLine game={game} card={card} owned={owned} buyer={buyer} />
      <GrowthTrack card={card} owned={owned} />
      <AcquireLine game={game} card={card} owned={owned} />
      <Skill card={card} owned={owned} />
      <CardFoot card={card} owned={owned} />
    </CardFrame>
  );
}

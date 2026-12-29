import type { ReactNode } from 'react';
import { Help } from '#src/client/help/Help';
import {
  baseDetail,
  cashFlowDetail,
  liquidationDetail,
  type Owned,
  priceDetail,
  riskDetail,
  saleDetail,
  skillDetail,
} from '#src/client/v3/cards/companyDetail';
import { GrowthTrack } from '#src/client/v3/cards/GrowthTrack';
import { Markers } from '#src/client/v3/cards/Markers';
import { Needs, Provides } from '#src/client/v3/cards/Supply';
import {
  classes,
  INDUSTRY_CLASS,
  plain,
  SKILL_KINDS,
} from '#src/client/v3/labels';
import { supplyLinks } from '#src/client/v3/table';
import { companyOf } from '#src/v3/cards';
import { ACQUIRE_EFFECTS, INDUSTRY_NAME, STAGE_NAME } from '#src/v3/data/names';
import { P } from '#src/v3/data/params';
import {
  cashFlowOf,
  liquidationValue,
  purchasePrice,
  riskOf,
  saleBase,
  salePrice,
  skillActive,
  stageOf,
  terminalValue,
} from '#src/v3/rules';
import type { CompanyCard as Card, Holding } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

const MULTIPLES = Array.from(
  { length: (P.MMAX - P.MMIN) / P.MSTEP + 1 },
  (_, cell) => P.MMIN + cell * P.MSTEP
);

type PartProps = { game: GameView; card: Card; owned?: Owned };

function CardHead({ game, card, owned }: PartProps) {
  const industry = INDUSTRY_NAME[card.industry];
  const now = owned ? stageOf(owned.holding) : card.stage;
  const printed = STAGE_NAME[card.stage];
  const grown = now !== card.stage;
  return (
    <div className={`card-head ${INDUSTRY_CLASS[card.industry]}`}>
      <Help
        topic='industry'
        detail={[
          `这家公司属于${industry}业。${industry}现在的行业倍数是 ×${game.multiples[card.industry]}，基准是 ×${game.bases[card.industry]}。`,
        ]}
      >
        {industry}
      </Help>
      <Help
        topic='stage'
        className='stage'
        detail={[
          grown
            ? `牌面是${printed}期，已经养到${STAGE_NAME[now]}期。`
            : `这家公司是${printed}期。`,
        ]}
      >
        {grown ? `${printed} → ${STAGE_NAME[now]}期` : `${printed}期`}
      </Help>
    </div>
  );
}

function CardTitle({ game, card, owned }: PartProps) {
  const flow = owned ? cashFlowOf(owned.seat, owned.holding) : card.cashFlow;
  return (
    <div className='card-title'>
      <span>
        <strong>{card.name}</strong>
        {card.unicorn && (
          <Help topic='unicorn' className='chip unicorn'>
            独角兽
          </Help>
        )}
      </span>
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

function PriceStrip({ game, card }: { game: GameView; card: Card }) {
  const viewer = game.you === null ? null : game.players[game.you];
  return (
    <Help
      topic='price'
      className='strip'
      detail={priceDetail(game, card, viewer)}
    >
      {MULTIPLES.map(multiple => (
        <span
          key={multiple}
          className={multiple === game.multiples[card.industry] ? 'now' : ''}
        >
          <small>×{multiple}</small>
          {card.priceBase * multiple}
        </span>
      ))}
    </Help>
  );
}

/** What the card costs the viewer, or what a company on the table fetches now. */
function PriceNow({ game, card, owned }: PartProps) {
  if (owned) {
    const sellable =
      owned.holding.pillMarkers === 0 && saleBase(owned.seat, owned.holding) > 0;
    return (
      <Help topic='exit' detail={saleDetail(game, owned)}>
        {sellable
          ? `售价 ${salePrice(game, owned.seat, owned.holding)}`
          : '不能出售'}
      </Help>
    );
  }
  if (game.you === null) return null;
  const viewer = game.players[game.you];
  return (
    <Help topic='price' detail={priceDetail(game, card, viewer)}>
      你买付 <b>{purchasePrice(game, viewer, card)}</b>
    </Help>
  );
}

function RiskLine({ game, card, owned }: PartProps) {
  const risk = owned ? riskOf(owned.seat, owned.holding) : card.risk;
  const reading = owned && terminalValue(game, owned.seat, owned.holding);
  return (
    <div className='card-line'>
      <Help topic='risk' detail={riskDetail(game, card, owned)}>
        风险 {risk}
        {reading
          ? ` · 终值 ${reading.value}${reading.multiple ? `（×${reading.multiple}）` : ''}`
          : ` · 终值 ×${P.TB - risk}`}
      </Help>
      <PriceNow game={game} card={card} owned={owned} />
    </div>
  );
}

function AcquireEffect({ card }: { card: Card }) {
  const effect = ACQUIRE_EFFECTS[card.acquire];
  return (
    <Help
      topic='acquireEffect'
      className='effect'
      detail={[`${effect.name}：${effect.text}`]}
    >
      <b>收购时</b> {effect.name}：{effect.text}
    </Help>
  );
}

function Skill({ card, owned }: { card: Card; owned?: Owned }) {
  const active = !owned || skillActive(owned.seat, owned.holding);
  return (
    <Help
      topic='skill'
      className={classes('skill', !active && 'off')}
      detail={skillDetail(card, owned)}
    >
      <span className={`skill-kind ${card.skillType}`}>
        {SKILL_KINDS[card.skillType]}
      </span>{' '}
      <strong>{card.skillName}</strong>
      {!active && <span className='inactive'>未生效</span>} {card.skillText}
    </Help>
  );
}

function CardFoot({ card, owned }: { card: Card; owned?: Owned }) {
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

/** Why this card is worth more to the viewer than to others: it fits their supply chain. */
function Links({ game, cardId }: { game: GameView; cardId: string }) {
  if (game.you === null) return null;
  const links = supplyLinks(game.players[game.you], cardId);
  if (links.length === 0) return null;
  return (
    <Help topic='supply' className='link-badge' detail={links}>
      ★ {links.join('；')}
    </Help>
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
  still,
  children,
}: {
  game: GameView;
  cardId: string;
  holding?: Holding;
  /** Whose company it is, when it is one. */
  playerIndex?: number;
  /** A second picture of a card that lies elsewhere too; it takes no part in animations. */
  still?: boolean;
  children?: ReactNode;
}) {
  const card = companyOf(cardId);
  const owned =
    holding && playerIndex !== undefined
      ? { holding, seat: game.players[playerIndex], playerIndex }
      : undefined;
  return (
    <div className='card company' data-card-id={still ? undefined : cardId}>
      <CardHead game={game} card={card} owned={owned} />
      <div className='card-body'>
        <CardTitle game={game} card={card} owned={owned} />
        {!owned && <Links game={game} cardId={cardId} />}
        <Needs game={game} card={card} owned={owned} />
        <Provides game={game} card={card} />
        <PriceStrip game={game} card={card} />
        <RiskLine game={game} card={card} owned={owned} />
        <GrowthTrack game={game} card={card} owned={owned} />
        {owned && <Markers game={game} owned={owned} />}
        {!owned && <AcquireEffect card={card} />}
        <Skill card={card} owned={owned} />
        <CardFoot card={card} owned={owned} />
        {children}
      </div>
    </div>
  );
}

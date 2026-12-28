import type { ReactNode } from 'react';
import { INDUSTRY_CLASS } from '#src/client/game/labels';
import { cardOf } from '#src/game/cards';
import {
  INDUSTRY_NAMES,
  MULTIPLE_MAX,
  MULTIPLE_MIN,
  STAGE_NAMES,
  TERMINAL_BASE,
} from '#src/game/constants';
import { DRIVERS } from '#src/game/data/drivers';
import { SKILLS } from '#src/game/data/skills';
import {
  buyMultiple,
  currentCashFlow,
  efficiencyOf,
  riskOf,
} from '#src/game/rules';
import type {
  CompanyCard,
  DriverCard,
  Holding,
  Industry,
  Seat,
} from '#src/game/types';

const MULTIPLES = Array.from(
  { length: MULTIPLE_MAX - MULTIPLE_MIN + 1 },
  (_, step) => MULTIPLE_MIN + step
);

type CardFrameProps = {
  selected?: boolean;
  onClick?: () => void;
  children?: ReactNode;
};

function GrowthTrack({ card, growth }: { card: CompanyCard; growth: number }) {
  if (card.growthCap === 0)
    return <div className='card-line muted'>没有增长潜力</div>;
  return (
    <div className='card-line'>
      <span className='pips'>
        {Array.from({ length: card.growthCap }, (_, pip) => (
          <span key={pip} className={pip < growth ? 'pip full' : 'pip'} />
        ))}
      </span>
      <span className='muted'>再投资 {card.reinvestCost}</span>
    </div>
  );
}

function Markers({ holding, seat }: { holding: Holding; seat: Seat }) {
  const efficiency = efficiencyOf(holding, seat);
  return (
    <div className='markers'>
      {efficiency > 0 && <span className='marker eff'>效率 +{efficiency}</span>}
      {holding.impairment > 0 && (
        <span className='marker imp'>减值 −{holding.impairment}</span>
      )}
      {holding.moat && <span className='marker'>护城河</span>}
      {holding.restructured && <span className='marker'>已重组</span>}
      {holding.isNew && <span className='marker new'>今年新购</span>}
    </div>
  );
}

/** A company card. With a holding it shows the live numbers on the table. */
export function CompanyCardView({
  card,
  multiples,
  holding,
  seat,
  selected,
  onClick,
  children,
}: CardFrameProps & {
  card: CompanyCard;
  multiples: Record<Industry, number>;
  holding?: Holding;
  seat?: Seat;
}) {
  const owned = holding && seat;
  const cashFlow = owned ? currentCashFlow(holding, seat) : card.cashFlow;
  const risk = holding ? riskOf(holding) : card.risk;
  const current = buyMultiple(card, multiples);
  const skill = card.skill ? SKILLS[card.skill] : null;
  const className = ['card', selected && 'selected', onClick && 'clickable']
    .filter(Boolean)
    .join(' ');

  return (
    <div className={className} onClick={onClick}>
      <div className={`card-head ${INDUSTRY_CLASS[card.industry]}`}>
        <span>{INDUSTRY_NAMES[card.industry]}</span>
        <span className='stage'>{STAGE_NAMES[card.stage]}期</span>
      </div>
      <div className='card-body'>
        <div className='card-title'>
          <strong>{card.name}</strong>
          <span className='flow' title='当前现金流'>
            {cashFlow}
          </span>
        </div>
        <div className='strip' title='买入价：按行业倍数读'>
          {MULTIPLES.map(multiple => (
            <span key={multiple} className={multiple === current ? 'now' : ''}>
              <small>×{multiple}</small>
              {card.priceBase * multiple}
            </span>
          ))}
        </div>
        <div className='card-line'>
          <span>
            风险 {risk} → 终值 ×{TERMINAL_BASE - risk}
          </span>
        </div>
        <GrowthTrack card={card} growth={holding?.growth ?? 0} />
        {owned && <Markers holding={holding} seat={seat} />}
        {skill && (
          <div className='skill'>
            <strong>{skill.name}</strong> {skill.text}
          </div>
        )}
        <div className='card-foot'>
          <span>清算 {card.liquidation}</span>
          <span>定价基数 {card.priceBase}</span>
        </div>
        {children}
      </div>
    </div>
  );
}

const TIMING: Record<string, string> = {
  operate: '经营时',
  sell: '出售时',
  acquire: '收购时',
};

export function DriverCardView({
  card,
  selected,
  onClick,
  children,
}: CardFrameProps & { card: DriverCard }) {
  const spec = DRIVERS[card.type];
  const className = ['card', selected && 'selected', onClick && 'clickable']
    .filter(Boolean)
    .join(' ');
  return (
    <div className={className} onClick={onClick}>
      <div className={`card-head driver ${spec.conflict ? 'conflict' : ''}`}>
        <span>驱动牌</span>
        <span className='stage'>{TIMING[spec.timing]}打出</span>
      </div>
      <div className='card-body'>
        <div className='card-title'>
          <strong>{spec.name}</strong>
          <span className='cost' title='费用'>
            {spec.cost}
          </span>
        </div>
        <div className='driver-text'>{spec.text}</div>
        <div className='skill'>{spec.term}</div>
        {children}
      </div>
    </div>
  );
}

/** Any card by id: a company or a driver card. */
export function CardView({
  cardId,
  multiples,
  ...frame
}: CardFrameProps & {
  cardId: string;
  multiples: Record<Industry, number>;
}) {
  const card = cardOf(cardId);
  return card.kind === 'company' ? (
    <CompanyCardView card={card} multiples={multiples} {...frame} />
  ) : (
    <DriverCardView card={card} {...frame} />
  );
}

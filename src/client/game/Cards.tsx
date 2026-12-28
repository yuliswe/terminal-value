import type { ReactNode } from 'react';
import { INDUSTRY_CLASS } from '#src/client/game/labels';
import { Help } from '#src/client/help/Help';
import { cardOf } from '#src/game/cards';
import {
  BASELINE,
  INDUSTRY_NAMES,
  MAX_DRIVERS_PER_OPERATE,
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
  liquidationValue,
  reinvestCost,
  riskOf,
  saleBase,
  salePrice,
} from '#src/game/rules';
import type {
  CompanyCard,
  DriverCard,
  DriverSpec,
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

/** A company on the table: the holding and the player who owns it. */
type Owned = { holding: Holding; seat: Seat };

function GrowthTrack({ card, owned }: { card: CompanyCard; owned?: Owned }) {
  if (card.growthCap === 0)
    return (
      <div className='card-line'>
        <Help topic='growth' className='muted'>
          没有增长潜力
        </Help>
      </div>
    );
  const growth = owned?.holding.growth ?? 0;
  const nextCost = owned && reinvestCost(owned.holding, owned.seat, 0);
  return (
    <div className='card-line'>
      <Help
        topic='growth'
        className='pips'
        detail={[
          `这家公司最多放 ${card.growthCap} 个增长标记，现在放了 ${growth} 个。`,
          growth >= card.growthCap
            ? '已经放满，它长大了：风险 −1。'
            : `再放 ${card.growthCap - growth} 个就长大，风险 −1。`,
        ]}
      >
        {Array.from({ length: card.growthCap }, (_, pip) => (
          <span key={pip} className={pip < growth ? 'pip full' : 'pip'} />
        ))}
      </Help>
      <Help
        topic='reinvest'
        className='muted'
        detail={[
          `牌面的再投资成本是 ${card.reinvestCost}。`,
          ...(nextCost === undefined
            ? []
            : [`算上理念和技能，你现在放下一个增长标记要付 ${nextCost}。`]),
        ]}
      >
        再投资 {card.reinvestCost}
      </Help>
    </div>
  );
}

function Markers({ holding, seat }: Owned) {
  const efficiency = efficiencyOf(holding, seat);
  return (
    <div className='markers'>
      {efficiency > 0 && (
        <Help
          topic='efficiency'
          className='marker eff'
          detail={[
            `这家公司有 ${efficiency} 个效率标记，现金流 +${efficiency}。`,
          ]}
        >
          效率 +{efficiency}
        </Help>
      )}
      {holding.impairment > 0 && (
        <Help
          topic='impairment'
          className='marker imp'
          detail={[
            `这家公司有 ${holding.impairment} 个减值标记，现金流 −${holding.impairment}。`,
          ]}
        >
          减值 −{holding.impairment}
        </Help>
      )}
      {holding.moat && (
        <Help topic='moat' className='marker'>
          护城河
        </Help>
      )}
      {holding.restructured && (
        <Help topic='restructured' className='marker'>
          已重组
        </Help>
      )}
      {holding.isNew && (
        <Help
          topic='lockup'
          className='marker new'
          detail={[`你为它付了 ${holding.paid} 现金。`]}
        >
          今年新购
        </Help>
      )}
    </div>
  );
}

/** Cash flow of a declining company and the sale base never go below zero. */
function flooredNote(raw: number, used: number): string {
  return raw < used ? `，最低是 ${used}，所以按 ${used} 算` : '';
}

/** A number with a real minus sign, for the sums shown in the rules modal. */
function plain(value: number): string {
  return `${value}`.replace('-', '−');
}

function unownedFlowLine(flow: number): string {
  if (flow < 0)
    return `牌面现金流 ${plain(flow)}：买下后每年要付 ${-flow} 现金，直到把它养大。`;
  if (flow === 0)
    return '牌面现金流 0：买下后它暂时不给你现金，要靠增长标记把它养大。';
  return `牌面现金流 ${flow}：买下后每年财年结算给你 ${flow} 现金。`;
}

function cashFlowDetail(card: CompanyCard, owned?: Owned): string[] {
  if (!owned) return [unownedFlowLine(card.cashFlow)];
  const { holding, seat } = owned;
  const efficiency = efficiencyOf(holding, seat);
  const flow = currentCashFlow(holding, seat);
  const raw = card.cashFlow + holding.growth + efficiency - holding.impairment;
  return [
    `牌面 ${plain(card.cashFlow)} + 增长 ${holding.growth} + 效率 ${efficiency} − 减值 ${holding.impairment} = ${plain(raw)}${flooredNote(raw, flow)}`,
  ];
}

function priceDetail(args: {
  card: CompanyCard;
  multiples: Record<Industry, number>;
  owned?: Owned;
}): string[] {
  const { card, multiples, owned } = args;
  const current = buyMultiple(card, multiples);
  const industry = INDUSTRY_NAMES[card.industry];
  const lines = [
    `${industry}现在的行业倍数是 ×${multiples[card.industry]}。这张牌读 ×${current} 那一格：${card.priceBase * current}。`,
  ];
  if (!owned) return lines;
  const { holding, seat } = owned;
  const base = saleBase(holding, seat);
  const price = salePrice({ holding, seat, multiples });
  lines.push(
    base > 0
      ? `你已经拥有它。现在出售可得 ${price}（出售基数 ${base}）。`
      : '你已经拥有它。它的出售基数是 0，不能出售，只能清算。'
  );
  return lines;
}

function riskDetail(card: CompanyCard, risk: number, owned?: Owned): string[] {
  const multiple = TERMINAL_BASE - risk;
  const lines = [`这家公司现在风险 ${risk}，终值倍数 ×${multiple}。`];
  if (risk !== card.risk) lines.push(`牌面的风险是 ${card.risk}。`);
  if (owned) {
    const flow = Math.max(currentCashFlow(owned.holding, owned.seat), 0);
    lines.push(
      `按终值算：现金流 ${flow} × ${multiple} = ${flow * multiple} 分。`
    );
  }
  return lines;
}

function baseDetail(card: CompanyCard, owned?: Owned): string[] {
  if (!owned) return [`这家公司的定价基数是 ${card.priceBase}。`];
  const { holding, seat } = owned;
  const efficiency = efficiencyOf(holding, seat);
  const raw = card.priceBase + holding.growth + efficiency - holding.impairment;
  return [
    `出售基数 = 定价基数 ${card.priceBase} + 增长 ${holding.growth} + 效率 ${efficiency} − 减值 ${holding.impairment} = ${plain(raw)}${flooredNote(raw, saleBase(holding, seat))}`,
  ];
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
  const owned = holding && seat ? { holding, seat } : undefined;
  const cashFlow = owned
    ? currentCashFlow(owned.holding, owned.seat)
    : card.cashFlow;
  const risk = holding ? riskOf(holding) : card.risk;
  const industry = INDUSTRY_NAMES[card.industry];
  const stage = STAGE_NAMES[card.stage];
  const current = buyMultiple(card, multiples);
  const skill = card.skill ? SKILLS[card.skill] : null;
  const className = ['card', selected && 'selected', onClick && 'clickable']
    .filter(Boolean)
    .join(' ');

  return (
    <div className={className} onClick={onClick} data-card-id={card.id}>
      <div className={`card-head ${INDUSTRY_CLASS[card.industry]}`}>
        <Help
          topic='industry'
          detail={[
            `这家公司属于${industry}业。${industry}现在的行业倍数是 ×${multiples[card.industry]}，基准是 ×${BASELINE[card.industry]}。`,
          ]}
        >
          {industry}
        </Help>
        <Help
          topic='stage'
          className='stage'
          detail={[`这家公司是${stage}期。`]}
        >
          {stage}期
        </Help>
      </div>
      <div className='card-body'>
        <div className='card-title'>
          <strong>{card.name}</strong>
          <Help
            topic='cashFlow'
            className='flow'
            detail={cashFlowDetail(card, owned)}
          >
            {cashFlow}
          </Help>
        </div>
        <Help
          topic='price'
          className='strip'
          detail={priceDetail({ card, multiples, owned })}
        >
          {MULTIPLES.map(multiple => (
            <span key={multiple} className={multiple === current ? 'now' : ''}>
              <small>×{multiple}</small>
              {card.priceBase * multiple}
            </span>
          ))}
        </Help>
        <div className='card-line'>
          <Help topic='risk' detail={riskDetail(card, risk, owned)}>
            风险 {risk} → 终值 ×{TERMINAL_BASE - risk}
          </Help>
        </div>
        <GrowthTrack card={card} owned={owned} />
        {owned && <Markers {...owned} />}
        {skill && (
          <Help
            topic='skill'
            className='skill'
            detail={[`${skill.name}（${skill.english}）：${skill.text}`]}
          >
            <strong>{skill.name}</strong> {skill.text}
          </Help>
        )}
        <div className='card-foot'>
          <Help
            topic='liquidation'
            detail={[
              holding
                ? `现在清算这家公司得 ${liquidationValue(holding)} 现金。`
                : `牌面的清算价值是 ${card.liquidation}。`,
            ]}
          >
            清算 {card.liquidation}
          </Help>
          <Help topic='priceBase' detail={baseDetail(card, owned)}>
            定价基数 {card.priceBase}
          </Help>
        </div>
        {children}
      </div>
    </div>
  );
}

const TIMING: Record<DriverSpec['timing'], string> = {
  operate: '经营时',
  sell: '出售时',
  acquire: '收购时',
};

const TIMING_DETAIL: Record<DriverSpec['timing'], string> = {
  operate: `这张牌在「经营」行动里打出，每次经营最多打 ${MAX_DRIVERS_PER_OPERATE} 张。`,
  sell: '这张牌在「退出」行动里出售公司的同时打出，不需要做经营行动。',
  acquire: '这张牌在「收购」行动里买公司的同时打出，不需要做经营行动。',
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
    <div className={className} onClick={onClick} data-card-id={card.id}>
      <div className={`card-head driver ${spec.conflict ? 'conflict' : ''}`}>
        <Help
          topic='driver'
          detail={[
            `${spec.name}（${spec.english}）`,
            ...(spec.conflict
              ? ['这是一张冲突牌：它影响对手或整个行业。']
              : []),
          ]}
        >
          驱动牌
        </Help>
        <Help
          topic='driver'
          className='stage'
          detail={[TIMING_DETAIL[spec.timing]]}
        >
          {TIMING[spec.timing]}打出
        </Help>
      </div>
      <div className='card-body'>
        <div className='card-title'>
          <strong>{spec.name}</strong>
          <Help
            topic='driverCost'
            className='cost'
            detail={[
              spec.cost === 0
                ? `打出「${spec.name}」不用付钱。`
                : `打出「${spec.name}」要付 ${spec.cost} 现金。`,
            ]}
          >
            {spec.cost}
          </Help>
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

import type { ReactNode } from 'react';
import type { About } from '#src/client/help/about';
import { Help } from '#src/client/help/Help';
import { FIGURES } from '#src/client/help/text/things';
import { CardFrame } from '#src/client/v3/cards/CardFrame';
import { DRIVER_ART } from '#src/client/v3/cards/driverArt';
import { classes, INDUSTRY_CLASS } from '#src/client/v3/labels';
import { cardNameOf, driverSpecOf, isReportType } from '#src/v3/cards';
import { INDUSTRY_NAME } from '#src/v3/data/names';
import { driverCost } from '#src/v3/rules';
import type {
  DriverCard as Card,
  DriverSpec,
  DriverType,
  Industry,
} from '#src/v3/types';
import type { GameView } from '#src/v3/view';

const WHEN: Partial<Record<DriverType, string>> = {
  ctrl: '出售的同时打出',
  illiq: '收购的同时打出',
  raid: '做「收购」时打出',
  short: '调研时打出',
  long: '调研时打出',
};

function costDetail(spec: DriverSpec, cost: number): string[] {
  if (isReportType(spec.type)) return ['打出时不付费用。'];
  return [
    cost === spec.cost
      ? `打出「${spec.name}」要付 ${cost} 现金。`
      : `牌面费用 ${spec.cost}，算上你的理念和技能，付 ${cost}。`,
  ];
}

function whenPlayed(spec: DriverSpec): string {
  return WHEN[spec.type] ?? '经营时打出';
}

function cardAbout(spec: DriverSpec, cost: number): About {
  return {
    title: spec.name,
    english: spec.english,
    kind: `驱动牌 · ${whenPlayed(spec)}`,
    explain: [spec.text],
    state: costDetail(spec, cost),
  };
}

function costAbout(spec: DriverSpec, cost: number): About {
  return {
    kind: `驱动牌 · ${spec.name}`,
    explain: [FIGURES.driverCost],
    state: costDetail(spec, cost),
  };
}

/** A report has the colour and the name of its industry on it. */
function Band({
  spec,
  cost,
  industry,
}: {
  spec: DriverSpec;
  cost: number;
  industry?: Industry;
}) {
  return (
    <div
      className={classes(
        'card-band',
        industry ? INDUSTRY_CLASS[industry] : 'driver'
      )}
    >
      <Help
        topic={industry ? 'report' : 'driver'}
        about={cardAbout(spec, cost)}
      >
        {industry ? `${INDUSTRY_NAME[industry]} · 研究报告` : '驱动牌'}
      </Help>
      <Help
        topic='driverCost'
        className='stage'
        about={costAbout(spec, cost)}
      >
        {cost === 0 ? '免费' : `费用 ${cost}`}
      </Help>
    </div>
  );
}

/** What playing the card costs the viewer. A report is put down, not played, so it is free. */
function costFor(game: GameView, spec: DriverSpec): number {
  if (game.you === null || isReportType(spec.type)) return spec.cost;
  return driverCost(game, game.players[game.you], spec.cost);
}

export function DriverCard({
  game,
  card,
  still,
  action,
}: {
  game: GameView;
  card: Card;
  still?: boolean;
  /** What can be done with the card right where it lies, next to when it is played. */
  action?: ReactNode;
}) {
  // A report's name includes its industry.
  const spec = { ...driverSpecOf(card.type), name: cardNameOf(card.id) };
  const cost = costFor(game, spec);
  return (
    <CardFrame
      className='driver-card'
      cardId={card.id}
      name={spec.name}
      still={still}
      band={<Band spec={spec} cost={cost} industry={card.industry} />}
    >
      <div className='card-name'>
        <strong>{spec.name}</strong>
        <Help
          topic='driverCost'
          className='flow cost'
          about={costAbout(spec, cost)}
        >
          {cost}
        </Help>
      </div>
      <div
        className='driver-art'
        style={{ backgroundImage: `url("${DRIVER_ART[card.type]}")` }}
      />
      <div className='driver-when'>
        {whenPlayed(spec)}
        {action}
      </div>
      <div className='driver-text'>{spec.text}</div>
      <div className='card-foot'>{spec.english}</div>
    </CardFrame>
  );
}

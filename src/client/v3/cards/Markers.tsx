import type { CSSProperties } from 'react';
import { Help } from '#src/client/help/Help';
import { MARKER_ABOUT } from '#src/client/help/text/things';
import type { HelpTopicId } from '#src/client/help/topics';
import {
  debtDetail,
  dilutionDetail,
  linkWork,
  type Owned,
} from '#src/client/v3/cards/companyDetail';
import { linkedAbout } from '#src/client/v3/cards/companyAbout';
import { PLAYER_COLORS } from '#src/client/v3/labels';
import { orderWith } from '#src/client/v3/table';
import { companyOf } from '#src/v3/cards';
import { ELEMENT_NAME } from '#src/v3/data/names';
import { P } from '#src/v3/data/params';
import { dilutionMarkers } from '#src/v3/rules';
import type { GameView } from '#src/v3/view';

type Marker = {
  topic: HelpTopicId;
  text: string;
  /** `bad` for the ones that cost the owner something. */
  look?: 'bad';
  style?: CSSProperties;
  /** What such a marker means; `named` when it is not the topic itself. */
  means: string;
  named?: string;
  /** What this one does to the company now. */
  state?: string[];
};

type MaybeMarker = Marker | false;

/** Markers that change the company's cash flow. */
function flowMarkers({ holding }: Owned): MaybeMarker[] {
  const { efficiency, brandMarkers, impairment } = holding;
  return [
    holding.restructured && {
      topic: 'restructured',
      text: '已重组',
      means: MARKER_ABOUT.restructured,
    },
    impairment > 0 && {
      topic: 'impairment',
      text: `减值 ×${impairment}`,
      means: MARKER_ABOUT.impairment,
      look: 'bad',
      state: [`${impairment} 个减值标记，现金流 −${2 * impairment}。`],
    },
    efficiency > 0 && {
      topic: 'efficiency',
      text: `效率 ×${efficiency}`,
      means: MARKER_ABOUT.efficiency,
      state: [
        `${efficiency} 个效率标记，现金流 +${2 * efficiency}。其中品牌沉淀给的 ${brandMarkers} 个。`,
      ],
    },
  ];
}

/** What a flagship is doing for the company: not a marker on the card, but shown as one. */
function LinkTag({ owned }: { owned: Owned }) {
  const link = linkWork(owned);
  if (!link) return null;
  return (
    <Help topic='flagship' className='marker linked' about={linkedAbout(link)}>
      联动 +{link.cash}
      {link.risk > 0 && ` 风险 −${link.risk}`}
    </Help>
  );
}

/** Markers from financing, takeovers, and what protects the company. */
function valueMarkers(game: GameView, owned: Owned): MaybeMarker[] {
  const { holding } = owned;
  const diluted = dilutionMarkers(holding);
  return [
    holding.debt > 0 && {
      topic: 'debt',
      text: `债务 ×${holding.debt}`,
      means: MARKER_ABOUT.debt,
      look: 'bad',
      state: debtDetail(game, owned),
    },
    diluted > 0 && {
      topic: holding.pillMarkers > 0 ? 'pill' : 'dilution',
      text: `稀释 ×${diluted}`,
      means: MARKER_ABOUT[holding.pillMarkers > 0 ? 'pill' : 'dilution'],
      look: 'bad',
      state: dilutionDetail(game, owned),
    },
    holding.moat && {
      topic: 'moat',
      text: '护城河',
      means: MARKER_ABOUT.moat,
    },
    holding.patents > 0 && {
      topic: 'patent',
      text: `专利 ×${holding.patents}`,
      means: MARKER_ABOUT.patent,
      state: [
        `还有 ${holding.patents} 个专利标记。只要有，每年结算多给 ${P.PAT} 现金。`,
      ],
    },
  ];
}

/** The order another player has placed with this company, in that player's colour. */
function orderMarker(game: GameView, cardId: string): MaybeMarker {
  const order = orderWith(game, cardId);
  if (!order) return false;
  const customer = game.players[order.playerIndex].name;
  return {
    topic: 'order',
    text: `${customer}的订单`,
    named: `${customer}的订单`,
    means: MARKER_ABOUT.order,
    style: {
      background: PLAYER_COLORS[order.playerIndex],
      borderColor: PLAYER_COLORS[order.playerIndex],
      color: '#fff',
    },
    state: [
      `${customer}的${order.customer}在向它外购${ELEMENT_NAME[order.need]}，它不能再接别的订单。`,
    ],
  };
}

/** What has been used up, or is waiting to be used. */
function usedMarkers({ holding }: Owned): MaybeMarker[] {
  return [
    holding.freeReinvest && {
      topic: 'reinvest',
      text: '再投资免费',
      named: '再投资免费',
      means: MARKER_ABOUT.freeReinvest,
    },
  ];
}

/** The markers lying on a company, in one line that scrolls sideways when it is full. */
export function Markers({ game, owned }: { game: GameView; owned: Owned }) {
  const { name } = companyOf(owned.holding.cardId);
  const markers = [
    ...flowMarkers(owned),
    ...valueMarkers(game, owned),
    orderMarker(game, owned.holding.cardId),
    ...usedMarkers(owned),
  ].filter((marker): marker is Marker => marker !== false);
  return (
    <div className='markers'>
      <LinkTag owned={owned} />
      {markers.map(({ topic, text, look, style, means, named, state }) => (
        <Help
          key={text}
          topic={topic}
          className={look ? `marker ${look}` : 'marker'}
          style={style}
          about={{ title: named, kind: `标记 · ${name}`, explain: [means], state }}
        >
          {text}
        </Help>
      ))}
    </div>
  );
}

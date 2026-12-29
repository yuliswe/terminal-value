import type { CSSProperties } from 'react';
import { Help } from '#src/client/help/Help';
import type { HelpTopicId } from '#src/client/help/topics';
import {
  debtDetail,
  dilutionDetail,
  type Owned,
} from '#src/client/v3/cards/companyDetail';
import { PLAYER_COLORS } from '#src/client/v3/labels';
import { orderWith } from '#src/client/v3/table';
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
  detail?: string[];
};

type MaybeMarker = Marker | false;

/** Markers that change the company's cash flow. */
function flowMarkers({ holding }: Owned): MaybeMarker[] {
  const { efficiency, boughtEfficiency, brandMarkers, impairment } = holding;
  return [
    holding.restructured && { topic: 'restructured', text: '已重组' },
    impairment > 0 && {
      topic: 'impairment',
      text: `减值 ×${impairment}`,
      look: 'bad',
      detail: [`${impairment} 个减值标记，现金流 −${2 * impairment}。`],
    },
    efficiency > 0 && {
      topic: 'efficiency',
      text: `效率 ×${efficiency}`,
      detail: [
        `${efficiency} 个效率标记，现金流 +${2 * efficiency}。其中买来的 ${boughtEfficiency} 个，品牌沉淀给的 ${brandMarkers} 个。`,
      ],
    },
  ];
}

/** Markers from financing, takeovers, and what protects the company. */
function valueMarkers(game: GameView, owned: Owned): MaybeMarker[] {
  const { holding } = owned;
  const diluted = dilutionMarkers(holding);
  return [
    holding.debt > 0 && {
      topic: 'debt',
      text: `债务 ×${holding.debt}`,
      look: 'bad',
      detail: debtDetail(game, owned),
    },
    diluted > 0 && {
      topic: holding.pillMarkers > 0 ? 'pill' : 'dilution',
      text: `稀释 ×${diluted}`,
      look: 'bad',
      detail: dilutionDetail(game, owned),
    },
    holding.moat && { topic: 'moat', text: '护城河' },
    holding.patents > 0 && {
      topic: 'patent',
      text: `专利 ×${holding.patents}`,
      detail: [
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
    style: {
      background: PLAYER_COLORS[order.playerIndex],
      borderColor: PLAYER_COLORS[order.playerIndex],
      color: '#fff',
    },
    detail: [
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
      detail: ['今年财年结算时，它的第一次再投资不用付钱。'],
    },
    holding.skillUsedThisYear && {
      topic: 'skill',
      text: '技能今年已用',
      detail: ['经营时发动的技能每家公司每年只能用一次，明年可以再用。'],
    },
    holding.onceUsed && {
      topic: 'skill',
      text: '整局一次已用',
      detail: ['这个技能整局只能用一次，已经用过。'],
    },
  ];
}

/** The markers lying on a company, in one line that scrolls sideways when it is full. */
export function Markers({ game, owned }: { game: GameView; owned: Owned }) {
  const markers = [
    ...flowMarkers(owned),
    ...valueMarkers(game, owned),
    orderMarker(game, owned.holding.cardId),
    ...usedMarkers(owned),
  ].filter((marker): marker is Marker => marker !== false);
  return (
    <div className='markers'>
      {markers.map(({ topic, text, look, style, detail }) => (
        <Help
          key={text}
          topic={topic}
          className={look ? `marker ${look}` : 'marker'}
          style={style}
          detail={detail}
        >
          {text}
        </Help>
      ))}
    </div>
  );
}

import { Help } from '#src/client/help/Help';
import type { HelpTopicId } from '#src/client/help/topics';
import {
  debtDetail,
  dilutionDetail,
  type Owned,
  pillDetail,
} from '#src/client/v3/cards/companyDetail';
import { P } from '#src/v3/data/params';
import { isLocked } from '#src/v3/exit';
import type { GameView } from '#src/v3/view';

type Marker = {
  topic: HelpTopicId;
  text: string;
  look?: string;
  detail?: string[];
};

/** Markers that change what the company is worth. */
function valueMarkers(game: GameView, owned: Owned): (Marker | false)[] {
  const { holding } = owned;
  return [
    holding.efficiency > 0 && {
      topic: 'efficiency',
      text: `效率 ×${holding.efficiency}`,
      look: 'eff',
      detail: [
        `${holding.efficiency} 个效率标记，现金流 +${2 * holding.efficiency}。其中买来的 ${holding.boughtEfficiency} 个，品牌沉淀给的 ${holding.brandMarkers} 个。`,
      ],
    },
    holding.impairment > 0 && {
      topic: 'impairment',
      text: `减值 ×${holding.impairment}`,
      look: 'imp',
      detail: [
        `${holding.impairment} 个减值标记，现金流 −${2 * holding.impairment}。`,
      ],
    },
    holding.debt > 0 && {
      topic: 'debt',
      text: `债务 ×${holding.debt}`,
      look: 'imp',
      detail: debtDetail(game, owned),
    },
    holding.diluted && {
      topic: 'dilution',
      text: '稀释',
      look: 'imp',
      detail: dilutionDetail(game, owned),
    },
    holding.pillMarkers > 0 && {
      topic: 'pill',
      text: `毒丸 ×${holding.pillMarkers}`,
      look: 'imp',
      detail: pillDetail(game, owned),
    },
    holding.patents > 0 && {
      topic: 'patent',
      text: `专利 ×${holding.patents}`,
      look: 'eff',
      detail: [
        `还有 ${holding.patents} 个专利标记。只要有，每年结算多给 ${P.PAT} 现金。`,
      ],
    },
    holding.moat && { topic: 'moat', text: '护城河' },
    holding.restructured && { topic: 'restructured', text: '已重组' },
  ];
}

/** Markers that say what has happened to it this year or this game. */
function statusMarkers(owned: Owned): (Marker | false)[] {
  const { holding, seat } = owned;
  const locked = isLocked(seat, holding);
  return [
    holding.isNew && {
      topic: 'lockup',
      text: locked ? '今年新购 · 锁定' : '今年新购',
      look: 'new',
      detail: [
        `你为它付了 ${holding.pricePaid} 现金。`,
        locked
          ? '过了今年的财年结算才能出售或清算。'
          : '它没有锁定期，今年就可以退出。',
      ],
    },
    holding.age > 0 && {
      topic: 'age',
      text: `持有 ${holding.age} 年`,
      detail: [`它在主人手里已经过了 ${holding.age} 次财年结算。`],
    },
    holding.freeReinvest && {
      topic: 'reinvest',
      text: '再投资免费',
      look: 'eff',
      detail: ['今年财年结算时，它的第一次再投资不用付钱。'],
    },
    holding.skillUsedThisYear && {
      topic: 'skill',
      text: '技能今年已用',
      detail: ['主动技能每家公司每年只能用一次，明年可以再用。'],
    },
    holding.onceUsed && {
      topic: 'skill',
      text: '整局一次已用',
      detail: ['这个技能整局只能用一次，已经用过。'],
    },
  ];
}

export function Markers({ game, owned }: { game: GameView; owned: Owned }) {
  const markers = [...valueMarkers(game, owned), ...statusMarkers(owned)].filter(
    (marker): marker is Marker => marker !== false
  );
  if (markers.length === 0) return null;
  return (
    <div className='markers'>
      {markers.map(({ topic, text, look, detail }) => (
        <Help
          key={text}
          topic={topic}
          className={look ? `marker ${look}` : 'marker'}
          detail={detail}
        >
          {text}
        </Help>
      ))}
    </div>
  );
}

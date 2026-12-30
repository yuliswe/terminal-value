import type { About } from '#src/client/help/about';
import { skillExplained } from '#src/client/help/text/skills';
import { FIGURES, FLAGSHIP_BUY, LINK_RULE, STAGE_ABOUT } from '#src/client/help/text/things';
import {
  baseDetail,
  cashFlowDetail,
  growthDetail,
  heldLines,
  liquidationDetail,
  type LinkWork,
  type Owned,
  purchaseDetail,
  reinvestDetail,
  riskDetail,
  skillState,
  stripDetail,
  terminalDetail,
} from '#src/client/v3/cards/companyDetail';
import { FLAGSHIP_LABEL, SKILL_KINDS } from '#src/client/v3/labels';
import { needStates } from '#src/client/v3/table';
import { companyOf } from '#src/v3/cards';
import { COMPANIES } from '#src/v3/data/companies';
import {
  ACQUIRE_EFFECTS,
  ELEMENT_NAME,
  INDUSTRY_NAME,
  STAGE_NAME,
  TRAITS,
} from '#src/v3/data/names';
import { P } from '#src/v3/data/params';
import { hasReward, stageOf, supplyIndependent } from '#src/v3/rules';
import type { CompanyCard, Element, Industry, Seat } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

/** What each popup on a company card says about the very thing that was tapped. */

export function skillAbout(card: CompanyCard, owned?: Owned): About {
  return {
    title: card.skillName,
    english: card.skillEnglish,
    kind: `公司技能 · ${SKILL_KINDS[card.skillType]} · ${card.name}`,
    explain: skillExplained(card),
    state: owned && skillState(card, owned),
  };
}

/** The link of a flagship, which takes the place of a skill on its card. */
export function linkAbout(card: CompanyCard): About {
  return {
    title: card.skillName,
    kind: `龙头联动 · ${card.name}`,
    explain: [card.skillText, LINK_RULE],
  };
}

/** The tag on a company that a flagship is helping. */
export function linkedAbout({ flagship }: LinkWork): About {
  return {
    title: flagship.skillName,
    kind: '联动',
    explain: [
      `${flagship.name}的「${flagship.skillName}」在起作用。龙头离开你的公司时，它就没有了。`,
    ],
  };
}

export function acquireAbout(card: CompanyCard): About {
  const { name, text } = card.acquire
    ? ACQUIRE_EFFECTS[card.acquire]
    : { name: '', text: '' };
  return {
    title: name,
    kind: `收购时效果 · ${card.name}`,
    explain: [`从手牌买下${card.name}的那一刻触发一次：${text}`],
  };
}

export function stageAbout(card: CompanyCard, owned?: Owned): About {
  const now = owned ? stageOf(owned.holding) : card.stage;
  const grown = now !== card.stage;
  return {
    title: card.flagship ? FLAGSHIP_LABEL : `${STAGE_NAME[now]}期`,
    kind: `生命周期阶段 · ${card.name}`,
    explain: [STAGE_ABOUT[now]],
    state: [
      ...(grown
        ? [`牌面是${STAGE_NAME[card.stage]}期，已经养到${STAGE_NAME[now]}期。`]
        : []),
      ...(owned ? heldLines(owned) : []),
    ],
  };
}

/** The elements companies of an industry provide, read off the cards. */
function providedBy(industry: Industry): Element[] {
  const cards = COMPANIES.filter(card => card.industry === industry);
  return [...new Set(cards.flatMap(card => card.provides))];
}

function industriesWith(element: Element): string {
  const industries = COMPANIES.filter(card => card.provides.includes(element));
  return [...new Set(industries.map(card => INDUSTRY_NAME[card.industry]))].join(
    '、'
  );
}

export function industryAbout(game: GameView, card: CompanyCard): About {
  const { industry } = card;
  const name = INDUSTRY_NAME[industry];
  const gives = providedBy(industry).map(element => ELEMENT_NAME[element]);
  const trait = TRAITS[industry];
  return {
    title: name,
    kind: `行业 · ${card.name}`,
    explain: [
      gives.length > 0
        ? `${name}业公司里，有的能提供${gives.join('、')}。`
        : `${name}业公司只需要要素，不提供要素。`,
      `行业特性「${trait.name}」：${trait.text}`,
    ],
    state: [
      `${name}现在的行业倍数是 ×${game.multiples[industry]}，基准是 ×${game.bases[industry]}。`,
    ],
  };
}

export function unicornAbout(card: CompanyCard): About {
  const cells = card.steps1 + card.steps2;
  return {
    kind: card.name,
    explain: [
      `难养，养成之后很赚钱的初创公司。${card.name}要走 ${cells} 格，走完之后牌面现金流是 ${card.cashFlow + card.gains[cells]}。`,
    ],
  };
}

/** What having this need supplied is worth to the company. */
function needText(card: CompanyCard, element: Element): string {
  const more = [
    ...(supplyIndependent(card.skill) ? [] : ['它的技能才生效']),
    ...(card.steps1 > 0 ? ['它才能走过升级格'] : []),
  ];
  const complete = more.length > 0 ? `全部需要配齐，${more.join('，')}。` : '';
  return `${card.name}需要${ELEMENT_NAME[element]}。由你自己的公司配套，现金流 +${P.LINK}。${complete}`;
}

export function needAbout(
  game: GameView,
  card: CompanyCard,
  element: Element,
  owned?: Owned
): About {
  const state =
    owned &&
    needStates(game, owned.seat, owned.holding).find(
      ({ need }) => need === element
    );
  return {
    title: ELEMENT_NAME[element],
    kind: `要素 · ${card.name}需要`,
    explain: [
      needText(card, element),
      `能提供它的是${industriesWith(element)}业的公司。`,
    ],
    state: state && [`现在${state.text}。`],
  };
}

export function giveAbout(card: CompanyCard, element: Element): About {
  return {
    title: ELEMENT_NAME[element],
    kind: `要素 · ${card.name}提供`,
    explain: [
      `${card.name}提供${ELEMENT_NAME[element]}。你别的公司需要它时，由${card.name}配套，那家公司的现金流 +${P.LINK}。一家供货公司可以同时配套好几家。`,
    ],
  };
}

export function cashFlowAbout(
  game: GameView,
  card: CompanyCard,
  owned?: Owned
): About {
  return {
    kind: card.name,
    explain: [FIGURES.cashFlow],
    state: cashFlowDetail(game, card, owned),
  };
}

export function stripAbout(
  game: GameView,
  card: CompanyCard,
  owned?: Owned
): About {
  return {
    kind: card.name,
    explain: [FIGURES.strip],
    state: stripDetail(game, card, owned),
  };
}

export function buyAbout(
  game: GameView,
  card: CompanyCard,
  buyer: Seat,
  title: string,
  atPremium = false
): About {
  // Somebody with 溢价收购 has two prices for a company of the market: by way of the hand,
  // which stands on the card, and on the spot.
  const both =
    !atPremium && game.market.includes(card.id) && hasReward(buyer, 'premium');
  return {
    title,
    kind: card.name,
    explain: [card.flagship ? FLAGSHIP_BUY : FIGURES.buy],
    state: [
      ...purchaseDetail(game, card, buyer, atPremium),
      ...(both ? purchaseDetail(game, card, buyer, true) : []),
    ],
  };
}

/** The price a purchase without discounts costs, which is what the strip says. */
export function listedAbout(game: GameView, card: CompanyCard, title: string): About {
  return {
    title,
    kind: card.name,
    explain: ['这次买公司没有折扣，按价格条上现在的价格付。'],
    state: stripDetail(game, card),
  };
}

export function terminalAbout(
  game: GameView,
  owned: Owned,
  title: string
): About {
  return {
    title,
    kind: companyOf(owned.holding.cardId).name,
    explain: [FIGURES.terminal],
    state: terminalDetail(game, owned),
  };
}

export function riskAbout(
  game: GameView,
  card: CompanyCard,
  owned?: Owned
): About {
  return {
    title: '风险',
    kind: card.name,
    explain: [FIGURES.risk],
    state: riskDetail(game, card, owned),
  };
}

export function liquidationAbout(card: CompanyCard, owned?: Owned): About {
  return {
    kind: card.name,
    explain: [FIGURES.liquidation],
    state: liquidationDetail(card, owned),
  };
}

export function baseAbout(card: CompanyCard, owned?: Owned): About {
  return {
    kind: card.name,
    explain: [FIGURES.priceBase],
    state: baseDetail(card, owned),
  };
}

export function growthAbout(card: CompanyCard, owned?: Owned): About {
  return {
    kind: card.name,
    explain: [FIGURES.growth],
    state: growthDetail(card, owned),
  };
}

export function reinvestAbout(
  game: GameView,
  card: CompanyCard,
  owned?: Owned
): About {
  return {
    kind: card.name,
    explain: [FIGURES.reinvest],
    state: reinvestDetail(game, card, owned),
  };
}

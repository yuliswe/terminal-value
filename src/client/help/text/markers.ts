import type { HelpTopic, MarkerTopic } from '#src/client/help/types';
import { P } from '#src/v3/data/params';

export const MARKERS: Record<MarkerTopic, HelpTopic> = {
  efficiency: {
    title: '效率标记',
    english: 'Efficiency',
    body: [
      '每个让这家公司的现金流 +2，也进终值。它不占增长的格子，总数没有上限。',
      `来自：经营时付 ${P.EFF_COST} 买（每家公司最多买 ${P.EFF_MAX} 个）、驱动牌、公司技能，以及消费业的品牌沉淀。`,
    ],
    related: ['cashFlow', 'operate', 'trait'],
  },
  impairment: {
    title: '减值标记',
    english: 'Impairment',
    body: [
      '每个让这家公司的现金流 −2。',
      '每年财年结算第 7 步，没有重组的衰退期公司放 1 个，当前现金流已经是 0 的不放。有的宏观牌和技能也会放。',
      '驱动牌「正常化盈利」移除 1 个，「重组」移除全部。',
    ],
    related: ['cashFlow', 'stage', 'restructured', 'moat'],
  },
  debt: {
    title: '债务标记',
    english: 'Debt',
    body: [
      `融资时发债：在一家成熟期或衰退期公司上放 1 个，得 ${P.DEBT} 现金。初创期和成长期公司借不到钱。`,
      `这家公司的当前现金流每满 ${P.DEBT_PER_C} 可以放 1 个，一家最多 2 个。金融业公司能多放 1 个，上限仍是 2 个。「金融监管」翻出之后，门槛提高 2 点。`,
      `利息：每年每个标记付 ${P.INT_C} + 这家公司的风险。高利率时多付 1，低利率时少付 1。`,
      `终局每个 −${P.DEBT} 分。公司离场时，每个标记先从到手的钱里还 ${P.DEBT}。`,
      '「信贷紧缩」那一年不能发债。股权派不能发债。',
    ],
    related: ['finance', 'rate', 'risk', 'default'],
  },
  dilution: {
    title: '稀释标记',
    english: 'Dilution',
    body: [
      `增发或毒丸放在公司上的标记，双面，一面「稀释」，一面「毒丸」。每个让这家公司终局的终值倍数 −${P.DIL_TM}，终值最低减到 0。`,
      `增发只放 1 个，毒丸一次放 1 到 ${P.PILL_MAX} 个，所以一家公司最多 ${1 + P.PILL_MAX} 个。`,
      '没有重组的衰退期公司按清算价值记分：有 1 个稀释标记减半，有 2 个或更多记 0。',
      '公司没养成，稀释几乎没有代价；养成了，让出去的那部分就很贵。',
      '已经有稀释标记的公司不能再增发，不管标记是增发还是毒丸放的。衰退期公司不能增发。杠杆派不能增发。',
      '公司技能「回购」每次拿掉 1 个，两面都有时由你选。',
    ],
    related: ['finance', 'pill', 'scoring'],
  },
  pill: {
    title: '毒丸',
    english: 'Poison pill',
    body: [
      `拒绝恶意收购时放的稀释标记，毒丸那一面朝上。放 1 到 ${P.PILL_MAX} 个，由对方的报价决定，不能少放：按最低报价报的放 1 个，每多报「售价基数 × 2」多放 1 个。`,
      `对终值的影响和普通稀释标记一样：每个让终值倍数 −${P.DIL_TM}。所以公司越大、对方报得越高，毒丸越贵。公司每年的现金流照收。`,
      '只要还有毒丸标记，谁都不能再恶意收购这家公司，主人也不能出售它、不能在它上面增发，只能清算。违约时的被迫清算照常。',
      `公司技能「回购」每次付 ${P.BUYBACK} 现金拿掉 1 个。毒丸标记全部拿掉后，它重新可以出售，也重新可以被收购。`,
      '增发过的公司也可以启动毒丸。双方都不付现金。',
    ],
    related: ['hostile', 'dilution', 'exit'],
  },
  patent: {
    title: '专利标记',
    english: 'Patent life',
    body: [
      '医药公司进入成熟期时放 3 个，买来就是成熟期的在买下时放。',
      `只要还有专利标记，它每年结算多给 ${P.PAT} 现金。这笔钱不进当前现金流。`,
      '每年结算第 7 步拿掉 1 个。你另有一家提供「研发」的公司，那一年就不拿。',
    ],
    related: ['trait', 'settlement', 'supply'],
  },
  moat: {
    title: '护城河',
    english: 'Moat',
    body: [
      '驱动牌「护城河」放的永久标记：宏观牌不会再给这家公司放减值标记，放的时候风险 −1。',
      '巨石搜索的技能也叫护城河，它保护你所有的科技业公司，但不改风险。',
    ],
    related: ['risk', 'impairment', 'macro'],
  },
  restructured: {
    title: '已重组',
    english: 'Restructuring',
    body: [
      '衰退期公司的永久标记：年末不再放减值标记，终局按当前现金流算终值，不再按清算价值。',
      '来自驱动牌「重组」，同时移除所有减值标记；或公司技能「困境反转」，已有的减值标记不拿掉。',
    ],
    related: ['impairment', 'stage', 'scoring'],
  },
  lockup: {
    title: '今年新购与锁定期',
    body: [
      '今年新买的公司在锁定期：要过了今年的财年结算才能出售或清算。违约时被迫清算不受限制。',
      '衰退期的牌、短线派买的公司和蓝湾风电没有锁定期。',
      '终局被人触发时，今年买的公司不算终值，按你在它身上付出的现金记分。',
    ],
    related: ['acquire', 'exit', 'scoring'],
  },
  age: {
    title: '持有年数',
    body: [
      '这家公司在现在的主人手里过了几次财年结算。换了主人就从头数。',
      '过了 1 次才能被恶意收购。消费业公司每满 3 次放 1 个效率标记。长线派持有满 4 次的公司终局加分。',
    ],
    related: ['hostile', 'trait', 'philosophy'],
  },
};

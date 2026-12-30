// 《终值》第二版：设计数据。模拟和规则文档里的表都从这里出。
export const IND = ['T', 'H', 'C', 'I', 'F', 'R'];
export const IND_NAME = { T: '科技', H: '医药', C: '消费', I: '制造', F: '金融', R: '资源' };
export const STAGE_NAME = { S: '初创', G: '成长', M: '成熟', D: '衰退' };
export const ACTS = ['R', 'A', 'O', 'F', 'X', 'K'];
export const ACT_NAME = { R: '调研', A: '收购', O: '经营', F: '融资', X: '退出', K: '资本运作' };

export const P0 = {
  YEARS: 10, NACT: 3, HOLD: 5, HAND: 6, MARKET: 6, ROT: 3, HAND0: 4, CASH0: 50, SEAT: [0, 0, 2, 2],
  BASE: { T: 9, H: 9, C: 7, I: 7, F: 7, R: 7 }, MSTEP: 2, MMIN: 3, MMAX: 13, BMIN: 5, BMAX: 11,
  // 第四版 · 终局：每个人数的分数线（下标是人数）
  END_SCORE: [0, 0, 780, 790, 820],
  // 第四版 · 代替存款利息：分红派、浮存金每年给多少，通货膨胀让驱动牌贵多少
  DVD_CASH: 4, FLOAT_CASH: 3, INFL_DRIVER: 2,
  // 第四版 · 回购：读低几格，初创和成长加多少，回购计划少付多少、最低付多少
  BB_COLS: 1, BB_SG: 12, BB_CUT: 8, BB_MIN: 4,
  // 第四版 · 三种奖励：溢价收购读高几格，资产轮动多付多少，组合经营超出的每张多付多少；经营一次打几张驱动牌
  PREM_COLS: 1, ROTATE_CASH: 5, COMBO_CASH: 4, DRV_ACT: 2,
  // 第四版 · 里程碑条件：三足鼎立、造血、产业链、退出老手（退出数、公司数）、轻装、全周期、提效、压舱石（公司数、风险）
  N_TRIPOD: 3, N_FLOW: 30, N_CHAIN: 2, N_EXITS: 2, N_EXITHOLD: 2, N_CLEAN: 4, N_STAGES: 3, N_EFF: 2, N_SAFE: 3, N_SAFERISK: 1,
  // 第四版 · 龙头：各行业定价基数，现金流，风险，清算，联动加的现金流；护城河和信用那两张加的现金流、减的风险
  FLAG_BASE: { T: 20, H: 20, C: 26, I: 26, F: 26, R: 26 }, FLAG_CASH: 14, FLAG_RISK: 1, FLAG_LIQ: 12, FLAG_LINK: 3, FLAG_GUARD: 2, FLAG_CALM: 1,
  // 第四版 · 公开市场：驱动段几张、年末弃几张，龙头段几张；当场买时第一次加价至少多少、之后每次至少高多少
  MKT_DRV: 3, ROT_DRV: 1, MKT_FLAG: 3, RAISE_MIN: 10, RAISE_STEP: 5,
  // 试验用：年末弃掉的公司牌里，最左边几张让自己的行业 −1 格。0 = 弃牌不动倍数（现行规则）。
  ROT_DROP: 0,
  F_FOLLOW: 0, STAKE_MIN: 0, FOL_STAKE: 5, FOL_MIN: 3, TB: 10,
  DEBT: 20, DEBT_PEN: 20, DIL_PEN: 30, INT: 2, DEBT_PER: 8, EQ_MULT: 2, EQ_GROW: 2, EQ_NONE: 10, EQ_FIX: 14,
  G_DISC: 4, CMP_DISC: 12, LONG_PTS: 15, PAS_CASH: 10, PAS_DRIVER: 2, K_ADD: 0, V_M: 8, V_D: 6, CON_DISC: 14, MOM_CASH: 8, E_BONUS: 6,
  CHG_MAX: 2, CHG_CASH: 6, KACT: 2,
  MS_PTS: [20, 12, 8], MS_END: 5, MS_PLAY: 7,
  COSTADD: 0, COST_S: 5, COST_G: 1, PB_S: 0, PB_G: 0, PB_D: -1, PB_M: 0, PB_C: 1, PB_HM: -1, PB_F: 0, PB_R: 0, PB_T: 0, PB_H: 0, PB_I: 0, L_CASH: 3, AUTO_PB: 1, PB_UNI: 1, A_S: 0.47, A_G: 0.63, A_D: 0.8, FOC_ADD: 2, UTIL_MAX: 4, SLB: 12, CON_TOL: 1, PB_ID: 0, PB_FM: -1, PB_RS: -1, SUP_OWN: 0, SUP_CAP: 3, SUP_OUT_CF: 0, R_LO: 2, R_UP: 2, R_HI: 5, F_UP: 2, F_DN: 2, F_MID: 0, I_3: 2, I_2: 0, M_PR: 0.92, TURN: 12,
  M_CAPITAL: 170, M_COW: 44, M_ENGINE: 8, M_STAR: 14, M_COVER: 30,
  // 开关：每项新机制都能单独关掉
  F_CHARGE: 0, F_CAPITAL: 0, F_LINK: 1, F_TRAIT: 1, F_GATE: 1, F_APP: 1, LINK: 2, C_LINK: 0, OUT_LINK: 0, OUT_CAP: 1, F_J: 1, J_EARLY: 1, J_BONUS: 2, F_HALF: 0, RATE_R: 0, ACCEL_ADD: 6, T_TOP: 3, T_LOW: 2, STEP_CAP: 2, F_SHELL: 1, F_FLOOR: 1, MGMT: 14, MGMT_RISK: 2, PAT: 5, BRAND_MAX: 2, OUT_FEE: 4, ACCEL: 2, F_CHAIN: 1, F_MACRO2: 1, F_ONE: 1, F_FIN: 1, F_TILES: 1, F_UPG: 1, F_ACQ: 1, F_DTV: 1, F_DSLOT: 0, F_EFF: 1, F_LUCK: 0, F_KEEPTAG: 0,
  DISC: 0.93, VCARD: 5, ACTC: 2,
  // 对抗机制（第三轮）：公司只从市场来、创始公司、竞购、恶意收购、多空、研究报告、要素稀缺
  F_MKT: 1, MKT_ADD: 2, F_FOUND: 1, FOUND_CASH: 40, F_BID: 1, BID_F: 0.5,
  F_HOSTILE: 1, HOST_COLS: 2, PILL_MAX: 3, F_POS: 1, STAKE: 5, POS_MAX: 2, POS_CAP: 3, F_REP: 1, REP_MOVE: 2, BELIEF: 0.5, BLUFF: 1, SCARCE: 1, POS_FREE: 1, POS_MINV: 2, BID_MIN: 10, BID_STEP: 5,
  NEED_CUT: 1, NEED_S: 1, EQ_X: 1,
  // 研究报告：押多少、每格多少钱、每局几张、真报告多走几格、起手的人多算几个人头、假牌亏掉的比例（起手的人 2 人局另算）
  STAKES: [4, 8, 12], CELL_CASH: 12, REPORTS: 3, REAL_CELLS: 2, OPEN_BONUS: 1, FOL_LOSE: 0.5, OPEN_LOSE: 0.5, OPEN_LOSE2: 0.25,
  // 出售询价：最多高出「售价基数 × ASK_BASES」，至少 ASK_MIN；破产重组：扣分、补到多少、翻几张、抽几张
  ASK_BASES: 4, ASK_MIN: 10, REORG_PTS: 30, REORG_CASH: 90, REORG_PICK: 2, REORG_DRAW: 4,
  F_CFIN: 1, DIL_TM: 3, DEBT_PER_C: 6, INT_C: 1, EQ_OFF: 5, EQ_SG: 12, LOW_R: 2, F_STAKE: 1, STAKE_MAX: 15, BEL: [0.15, 0.35, 0.55, 0.75], ROT2: 3, MKT2: 0,
};

export const ELEM = { ore: '原料', energy: '能源', parts: '零部件', equip: '设备', compute: '算力', data: '数据', capital: '资金', cover: '保障', rnd: '研发' };
export const TRAITS = {
  R: ['产能过剩', '财年结算时，全场资源业公司不超过 2 家，每家多给 2；达到 5 家，每家少给 2。'],
  T: ['赢家通吃', '财年结算时，全场至少有 2 家科技业公司，现金流最高的那家多给 3，最低的那家少给 2。'],
  I: ['规模经济', '财年结算时，你有 3 家或更多制造业公司，每家多给 2。'],
  F: ['利差', '高利率时每家金融业公司多给 2，低利率时少给 2。金融业公司放债务标记的门槛低一级：现金流 6 以下也能放 1 个，满 6 就能放 2 个。'],
  H: ['专利期', '医药业公司进入成熟期时放 3 个专利标记。每年财年结算拿掉 1 个；你另有一家提供「研发」的公司的年份不拿。有专利标记时它多给 5。'],
  C: ['品牌沉淀', '消费业公司在你手里每满 3 次财年结算，放 1 个效率标记，最多 2 个。'],
};
export const ACQ = {
  cash: ['签约金', '得 5 现金。'],
  draw: ['尽调', '抽 2 张牌。'],
  grow: ['首轮投入', '它今年的再投资不用付。'],
  hype: ['造势', '这个行业的倍数再 +1 格。'],
  market: ['捡漏', '从公开市场拿 1 张公司牌，别人不能竞购。'],
  lender: ['授信', '可以立即发债一次，不占行动。'],
  synergy: ['协同', '每个与它有关的已配套需要得 3 现金。'],
  dividend: ['预分红', '立即得到它牌面现金流的一半，向上取整。'],
};

// 名字, 行业, 阶段, 现金流, 风险, 第一组格数, 第二组格数, 每格加多少, 再投资, 定价基数, 清算价值, 收购时, 需要, 提供, 技能id, 技能名, 英文, 类型(H持有 A主动 X离场), 文本
const ROWS = [
  ['量子芽', 'T', 'S', -6, 4, 3, 3, 4, 9, 3, 0, 'grow', 'capital,equip,energy', '', 'burn', '烧钱扩张', 'Cash burn', 'H', '财年结算时，可以付双倍的再投资，让它今年走两格。'],
  ['灵犀智能', 'T', 'S', -4, 3, 2, 2, 4, 9, 3, 0, 'draw', 'compute,data', '', 'rerate', '估值重估', 'Re-rating', 'H', '它每次升级时，这个行业的倍数 +1 格。'],
  ['微光芯片', 'T', 'S', -2, 3, 2, 1, 4, 8, 3, 2, 'cash', 'equip,ore', '', 'oplev', '经营杠杆', 'Operating leverage', 'H', '它每次升级时，免费放 1 个效率标记。'],
  ['极点云', 'T', 'G', 3, 2, 2, 0, 3, 7, 6, 2, 'draw', 'energy', 'compute,data', 'story', '叙事', 'Narrative', 'X', '升到成熟期之前出售，售价基数 +3。'],
  ['星图软件', 'T', 'G', 2, 2, 3, 0, 3, 6, 6, 2, 'cash', 'capital', 'data', 'analyst', '分析师覆盖', 'Analyst coverage', 'A', '任选一个行业，倍数 +1 格或 −1 格。'],
  ['蜂巢数据', 'T', 'G', 4, 2, 2, 0, 2, 5, 6, 3, 'draw', 'equip', 'data,compute', 'relval', '相对估值', 'Relative valuation', 'H', '终局时，它的终值倍数取 (10 − 风险) 和行业倍数里较高的。'],
  ['磐石软件', 'T', 'M', 7, 1, 0, 0, 0, 0, 6, 4, 'draw', '', 'compute,data', 'supplier', '核心供应商', 'Key supplier', 'H', '被它配套的你的每家公司，再投资 −2，最低 1。'],
  ['天枢精机', 'I', 'M', 8, 2, 0, 0, 0, 0, 8, 6, 'draw', 'energy', 'equip', 'spill', '技术外溢', 'Technology spillover', 'H', '每年财年结算，你一家初创期或成长期公司的再投资 −4。'],
  ['巨石搜索', 'T', 'M', 11, 2, 0, 0, 0, 0, 10, 6, 'hype', 'energy', 'data,compute', 'moat', '护城河', 'Moat', 'H', '你的科技业公司，宏观牌不会给它们放减值标记，「赢家通吃」也不会让它们少拿。'],
  ['白桦林场', 'R', 'D', 6, 2, 0, 0, 0, 0, 3, 6, 'draw', '', 'ore,energy', 'shell', '壳资源', 'Shell company', 'X', '清算它时多得 8 现金，并且可以立即从手牌收购一家公司。'],
  ['枯水电站', 'R', 'D', 5, 3, 0, 0, 0, 0, 2, 6, 'market', '', 'energy', 'harvest', '收割', 'Harvest', 'H', '它每次因衰退放减值标记时，你得 4 现金。'],
  ['北辰游戏', 'T', 'D', 10, 3, 0, 0, 0, 0, 4, 6, 'hype', '', 'compute,data', 'liqdiv', '清算分红', 'Liquidating dividend', 'A', '放 1 个减值标记，得 10 现金。'],

  ['启明基因', 'H', 'S', -7, 4, 3, 3, 5, 10, 3, 0, 'grow', 'capital,compute,equip', 'rnd', 'survival', '生存概率', 'Probability of survival', 'H', '它第一次升级时，风险 −2 而不是 −1。'],
  ['微针科技', 'H', 'S', -4, 3, 3, 1, 4, 9, 3, 0, 'draw', 'parts,ore', 'rnd', 'ip', '知识产权', 'Intellectual property', 'H', '它每次升级时，抽 2 张牌。'],
  ['脉搏手环', 'T', 'S', -3, 3, 1, 2, 5, 8, 2, 0, 'hype', 'parts,data', '', 'round', '融资轮', 'Financing round', 'H', '你增发的那一年，它的再投资不用付。'],
  ['康桥生物', 'H', 'G', 1, 3, 3, 0, 3, 7, 5, 2, 'grow', 'capital', 'rnd', 'target', '并购标的', 'Takeover target', 'X', '出售时，按高一格的行业倍数读售价。'],
  ['安和诊断', 'H', 'G', 4, 1, 2, 0, 2, 6, 6, 4, 'cash', 'equip', 'rnd', 'lowbeta', '低贝塔', 'Low beta', 'H', '买入时按当前倍数和基准中较低的读价；出售时按较高的读。'],
  ['悦龄康养', 'H', 'G', 5, 2, 1, 0, 3, 7, 6, 8, 'lender', 'cover,energy', '', 'sotp', '分部估值', 'Sum of the parts', 'X', '出售时，额外得 8 现金。'],
  ['远山医疗', 'H', 'G', 2, 2, 2, 0, 4, 8, 6, 4, 'draw', 'cover,capital', 'rnd', 'licenseOut', '对外授权', 'Out-licensing', 'X', '出售时，你每有 1 家其他医药业公司，多得 4 现金。'],
  ['仁济制药', 'H', 'M', 9, 1, 0, 0, 0, 0, 8, 6, 'dividend', 'rnd,ore', '', 'patent', '专利授权', 'Patent licensing', 'H', '财年结算时，你每有 1 家初创期、成长期公司，它多给 2，最多 4。'],
  ['天平器械', 'H', 'M', 5, 0, 0, 0, 0, 0, 7, 6, 'cash', 'rnd,parts', '', 'incubator', '孵化器', 'Incubator', 'H', '你收购初创期公司时，价格 −6。'],
  ['九州药运', 'H', 'M', 6, 1, 0, 0, 0, 0, 6, 6, 'market', 'rnd', '', 'wc', '营运资本', 'Working capital', 'A', '你每有 1 家公司，得 2 现金。'],
  ['同仁医院', 'H', 'M', 8, 0, 0, 0, 0, 0, 8, 8, 'cash', 'parts,cover', '', 'inelastic', '刚性需求', 'Inelastic demand', 'H', '风险偏好为「避险」的年份，它多给 4。'],
  ['回春堂药厂', 'H', 'D', 12, 3, 0, 0, 0, 0, 4, 8, 'dividend', '', '', 'turn', '困境反转', 'Turnaround', 'A', '付 12 现金，让它停止衰退；已有的减值标记保留。'],
  ['百草堂', 'H', 'D', 9, 3, 0, 0, 0, 0, 3, 8, 'cash', '', 'rnd', 'distress', '不良资产', 'Distressed assets', 'H', '你收购其他衰退期公司时，价格 −6。'],

  ['气泡星球', 'C', 'S', -3, 3, 2, 2, 4, 8, 2, 0, 'market', 'data,parts', '', 'tam', '潜在市场', 'Total addressable market', 'H', '它升到成熟期后，还能再付一次再投资走 1 格，现金流再 +4。'],
  ['野莓茶饮', 'C', 'S', -1, 2, 2, 2, 3, 7, 3, 0, 'grow', 'ore,capital', '', 'angel', '天使轮', 'Angel round', 'H', '它第一格的再投资不用付。'],
  ['萌宠到家', 'C', 'S', -5, 4, 3, 3, 4, 10, 3, 0, 'market', 'data,capital,compute', '', 'blitz', '闪电扩张', 'Blitzscaling', 'H', '风险偏好为「追捧」的年份，它的再投资不用付。'],
  ['小满咖啡', 'C', 'G', 3, 1, 2, 0, 2, 5, 6, 2, 'grow', 'ore,data', '', 'sector', '板块效应', 'Sector effect', 'H', '其他玩家收购这个行业的公司时，你得 3 现金。'],
  ['轻骑电动', 'C', 'G', 2, 3, 3, 0, 3, 6, 6, 3, 'cash', 'parts,energy', '', 'premium', '增长溢价', 'Growth premium', 'X', '出售时，它每有 1 个增长标记，多得 4 现金。'],
  ['驰远汽车', 'C', 'G', 4, 2, 2, 0, 3, 8, 7, 8, 'hype', 'parts,compute,capital', '', 'heat', '风口', 'Hot sector', 'H', '它所在行业的倍数高于基准的年份，它的再投资不用付。'],
  ['鹿角运动', 'C', 'G', 5, 2, 2, 0, 2, 6, 6, 3, 'cash', 'parts,data', '', 'franchise', '加盟', 'Franchising', 'H', '它每走一格，你得 3 现金。'],
  ['谷雨食品', 'C', 'M', 5, 1, 0, 0, 0, 0, 6, 4, 'synergy', 'ore,energy', '', 'mgmt', '管理层更换', 'Management change', 'A', '付 14 现金：你一家风险不低于 2 的成熟期或衰退期公司放 1 个效率标记，风险 −1。'],
  ['长青乳业', 'C', 'M', 9, 0, 0, 0, 0, 0, 8, 6, 'dividend', 'ore,cover', '', 'defensive', '防御性', 'Defensive', 'H', '宏观牌不会减少它的现金流；今年的宏观牌让任何行业倍数下降时，它多给 3。'],
  ['安居按揭', 'F', 'M', 7, 2, 0, 0, 0, 0, 8, 8, 'lender', 'data', 'capital', 'collateral', '资产抵押', 'Collateral', 'H', '你每次发债多得 8 现金。'],
  ['霓虹影院', 'C', 'D', 11, 2, 0, 0, 0, 0, 3, 12, 'lender', '', '', 'realty', '地产', 'Real estate', 'X', '清算时，它每有 1 个减值标记，多得 4 现金。'],
  ['老街影楼', 'C', 'D', 9, 2, 0, 0, 0, 0, 2, 10, 'cash', '', '', 'longtail', '长尾需求', 'Long tail', 'H', '衰退不会让它的现金流低于 4。'],
  ['青柠电子厂', 'I', 'D', 10, 4, 0, 0, 0, 0, 4, 5, 'hype', '', 'parts', 'breakup', '拆分出售', 'Break-up', 'X', '清算时，抽 2 张牌并多得 4 现金。'],

  ['云雀机器人', 'I', 'S', -3, 3, 2, 1, 5, 9, 3, 2, 'cash', 'compute,parts', '', 'cross', '交叉销售', 'Cross-selling', 'H', '它升到成熟期时，你其他每家初创期、成长期公司免费走 1 格。'],
  ['飞梭无人机', 'T', 'S', -5, 4, 2, 2, 5, 8, 2, 0, 'hype', 'data,capital', '', 'pivot', '转型', 'Pivot', 'H', '只要你另有一家公司，它的一个需要就算由自己配套。'],
  ['极光电池', 'I', 'S', -6, 4, 4, 2, 4, 9, 3, 2, 'grow', 'ore,energy,capital', '', 'spinout', '技术转让', 'Technology transfer', 'H', '它每次升级时，你的一家其他公司放 1 个效率标记。'],
  ['绿洲存储', 'T', 'G', 5, 3, 2, 0, 3, 8, 6, 4, 'synergy', 'equip', 'compute', 'cyc', '周期性', 'Cyclical', 'H', '财年结算时，它所在行业的倍数高于基准它多给 4，低于基准少给 4。'],
  ['立方代工', 'I', 'G', 4, 2, 1, 0, 4, 7, 6, 6, 'dividend', 'equip', 'parts', 'consol', '行业整合', 'Consolidation', 'X', '出售时额外得 6 现金，出售后行业倍数不下降。'],
  ['恒星硬件', 'I', 'G', 3, 2, 2, 0, 4, 9, 7, 6, 'cash', 'parts', 'equip', 'launch', '新品发布', 'Product launch', 'A', '它所在行业的倍数 +1 格，你得 4 现金。'],
  ['精工轴承', 'I', 'M', 6, 2, 0, 0, 0, 0, 6, 6, 'draw', 'ore', 'parts,equip', 'costLead', '成本领先', 'Cost leadership', 'H', '你的驱动牌费用 −2，最低 0。'],
  ['四方包装', 'I', 'M', 4, 0, 0, 0, 0, 0, 6, 6, 'synergy', '', 'parts,equip', 'buyback', '回购计划', 'Buyback program', 'H', '你回购时少付 8，最低付 4。'],
  ['远航重工', 'I', 'M', 10, 2, 0, 0, 0, 0, 9, 10, 'lender', 'energy', 'equip,parts', 'util', '产能利用率', 'Capacity utilization', 'H', '财年结算时，它每给你的一家公司配套，多给 2，最多 4。'],
  ['老矿钢铁', 'I', 'D', 11, 3, 0, 0, 0, 0, 4, 10, 'dividend', '', 'equip', 'exitOpt', '退出期权', 'Exit option', 'A', '立即清算它，不需要做「退出」，多得 6 现金。'],
  ['河西水泥', 'I', 'D', 9, 2, 0, 0, 0, 0, 3, 9, 'lender', '', 'parts', 'replace', '重置成本', 'Replacement cost', 'X', '清算所得至少等于你买它时付的价格。'],
  ['铁马车桥', 'I', 'D', 7, 3, 0, 0, 0, 0, 4, 7, 'synergy', '', 'parts,equip', 'slb', '售后回租', 'Sale-leaseback', 'A', '整局一次：得 12 现金，放 1 个减值标记。'],

  ['闪电钱包', 'F', 'S', -4, 4, 1, 3, 4, 8, 2, 0, 'cash', 'data,compute', '', 'network', '网络效应', 'Network effect', 'H', '它最后一格的再投资不用付。'],
  ['光年支付', 'F', 'S', -5, 3, 3, 3, 3, 8, 3, 0, 'cash', 'data,compute,cover', '', 'earlyrev', '早期收入', 'Early revenue', 'H', '它每配套一个需要，再多给 2。'],
  ['山野露营', 'C', 'S', -2, 3, 1, 2, 3, 7, 3, 0, 'draw', 'parts,ore', '', 'lean', '精益', 'Lean operation', 'H', '你不给它付再投资的年份，它不亏钱。'],
  ['北斗资管', 'F', 'G', 3, 2, 3, 0, 2, 5, 6, 6, 'draw', 'data', 'capital', 'roadshow', '路演', 'Roadshow', 'H', '你每次增发多得 4 现金。'],
  ['永安租赁', 'F', 'G', 5, 1, 1, 0, 2, 4, 6, 8, 'cash', 'equip', 'capital', 'pledge', '股权质押', 'Share pledge', 'A', '得到等于它所在行业倍数的现金。'],
  ['国望证券', 'F', 'G', 4, 3, 2, 0, 3, 6, 6, 4, 'hype', 'compute', 'capital', 'underwrite', '承销', 'Underwriting', 'H', '其他玩家每次发债或增发，你得 3 现金。'],
  ['江南银行', 'F', 'M', 10, 1, 0, 0, 0, 0, 10, 10, 'lender', '', 'capital,cover', 'license', '牌照', 'License', 'H', '这家公司可以多放 1 个债务标记，最多 3 个。'],
  ['泰和保险', 'F', 'M', 6, 0, 0, 0, 0, 0, 6, 6, 'draw', '', 'cover', 'float', '浮存金', 'Float', 'H', '每年财年结算多得 3 现金。'],
  ['金石信托', 'F', 'M', 7, 0, 0, 0, 0, 0, 7, 6, 'market', '', 'capital', 'research', '投研', 'Investment research', 'H', '你从牌库调研时，多抽 1 张，多留 1 张。'],
  ['旧票据行', 'F', 'D', 9, 2, 0, 0, 0, 0, 3, 11, 'cash', '', 'capital', 'contrarian', '逆向投资', 'Contrarian', 'H', '财年结算时，金融业倍数低于基准，它多给 6。'],
  ['邮路代办', 'F', 'D', 10, 2, 0, 0, 0, 0, 4, 9, 'market', '', 'cover', 'salvage', '残值', 'Salvage value', 'H', '你每次出售或清算其他公司时，得 5 现金。'],

  ['风谷氢能', 'R', 'S', -8, 4, 3, 3, 5, 9, 3, 0, 'grow', 'equip,capital,compute', '', 'subsidy', '补贴', 'Subsidy', 'H', '它还在初创期时，再投资 −4。'],
  ['蓝湾风电', 'R', 'G', 2, 1, 2, 0, 3, 7, 6, 6, 'lender', 'equip', 'energy', 'liquidity', '流动性', 'Liquidity', 'H', '它没有锁定期：买入当年就可以出售。'],
  ['青山铜业', 'R', 'G', 6, 3, 1, 0, 3, 6, 6, 8, 'cash', 'energy', 'ore', 'carveout', '分拆上市', 'Carve-out', 'X', '出售时，抽 2 张牌并多得 4 现金。'],
  ['海角交易所', 'F', 'G', 6, 2, 2, 0, 2, 8, 7, 6, 'cash', 'compute', 'capital,data', 'take', '交易抽成', 'Take rate', 'H', '其他玩家每次出售公司，你得 3 现金。'],
  ['北原石油', 'R', 'M', 12, 2, 0, 0, 0, 0, 9, 10, 'dividend', '', 'energy,ore', 'finlev', '财务杠杆', 'Financial leverage', 'H', '财年结算时，你每有 1 个债务标记，它多给 2，最多 4。'],
  ['清源水务', 'R', 'M', 4, 1, 0, 0, 0, 0, 7, 8, 'lender', 'energy', 'ore', 'rating', '投资级评级', 'Credit rating', 'H', '你每年少付 3 点债务利息，最低 0。'],
  ['金沙矿业', 'R', 'M', 8, 1, 0, 0, 0, 0, 8, 8, 'dividend', '', 'ore', 'haven', '避险资产', 'Safe haven', 'H', '财年结算时，每有 1 个行业倍数低于基准，它多给 2，最多 4。'],
  ['西岭电网', 'R', 'M', 11, 1, 0, 0, 0, 0, 7, 8, 'dividend', 'capital', 'energy', 'yield', '高股息', 'Dividend yield', 'H', '你今年没有做「收购」的话，财年结算时它多给 3。'],
  ['黑石煤业', 'R', 'D', 13, 4, 0, 0, 0, 0, 5, 10, 'dividend', '', 'energy', 'deep', '深度价值', 'Deep value', 'H', '它的买入价永远按 ×3 读。'],
  ['荒原油砂', 'R', 'D', 10, 4, 0, 0, 0, 0, 4, 11, 'cash', '', 'energy,ore', 'securitize', '资产证券化', 'Securitization', 'A', '整局一次：得到等于它清算价值的现金，它的清算价值变为 0。'],
  ['沃土化肥', 'R', 'D', 8, 3, 0, 0, 0, 0, 3, 12, 'synergy', '', 'ore', 'hidden', '隐蔽资产', 'Hidden assets', 'X', '持有它满一次财年结算之后清算，得到双倍的清算价值。'],
];
const K = ['n', 'ind', 'st', 'cf', 'risk', 'd1', 'd2', 'step', 'cost', 'pb', 'liq', 'acq', 'needs', 'prov', 'sid', 'sname', 'sen', 'stype', 'stext'];
function intrinsic(c, P) {
  const h = 8, ds = 0.93; let pv = 0, df = 1;
  if (c.st === 'D') { for (let t = 0; t < h; t++) { pv += Math.max(c.cf - 2 * t, 0) * df; df *= ds; } return pv + c.liq * 0.6; }
  const n = c.d1 + c.d2; let g = 0, risk = c.risk;
  for (let t = 1; t <= h; t++) { let v = c.cf + c.gains[g]; if (g < n) { v -= c.cost; g++; if (c.st === 'S' ? (g === c.d1 || g === n) : g === n) risk--; } pv += v * df; if (t < h) df *= ds; }
  return pv + Math.max(c.cf + c.gains[g], 0) * (P.TB - risk) * df;
}
// 要素稀缺：每种要素只留 3 家左右的供货商（保障 2 家），一共 23 张牌
export const SCARCE_PROV = {
  金沙矿业: 'ore', 沃土化肥: 'ore', 北原石油: 'energy,ore', 西岭电网: 'energy', 黑石煤业: 'energy',
  立方代工: 'parts', 青柠电子厂: 'parts', 远航重工: 'equip,parts', 天枢精机: 'equip', 老矿钢铁: 'equip',
  绿洲存储: 'compute', 北辰游戏: 'compute', 磐石软件: 'compute,data', 巨石搜索: 'data', 星图软件: 'data',
  金石信托: 'capital', 旧票据行: 'capital', 永安租赁: 'capital', 江南银行: 'capital,cover', 泰和保险: 'cover',
  康桥生物: 'rnd', 安和诊断: 'rnd', 百草堂: 'rnd',
};
export function companies(P = P0) {
  return ROWS.map(r => {
    const c = { k: 'co' };
    K.forEach((key, i) => { c[key] = r[i]; });
    c.needs = c.needs ? c.needs.split(',') : []; c.prov = c.prov ? c.prov.split(',') : [];
    if (P.SCARCE) { c.prov = SCARCE_PROV[c.n] ? SCARCE_PROV[c.n].split(',') : []; if (P.NEED_CUT && ((c.st === 'S' && c.needs.length > P.NEED_S + (c.d1 + c.d2 >= 6 ? 1 : 0)) || (c.st === 'M' && c.needs.length > 1))) c.needs = c.needs.slice(0, c.st === 'S' ? P.NEED_S + (c.d1 + c.d2 >= 6 ? 1 : 0) : 1); }
    c.uni = c.d1 + c.d2 >= 6;
    if (c.cost) c.cost += P.COSTADD + (c.st === 'S' ? P.COST_S : P.COST_G);
    { const n = c.d1 + c.d2; c.gains = [0];
      if (P.F_J && c.st === 'S') { const tot = c.step * n + P.J_BONUS, late = tot - P.J_EARLY * c.d1; for (let k = 1; k <= n; k++) c.gains[k] = k <= c.d1 ? P.J_EARLY * k : P.J_EARLY * c.d1 + Math.round(late * (k - c.d1) / c.d2); }
      else for (let k = 1; k <= n + 1; k++) c.gains[k] = c.step * k;
      if (c.gains.length === n + 1) c.gains[n + 1] = c.gains[n] + c.step; }
    if (c.st === 'M' && P.M_PR) c.pb = Math.round(P.M_PR * c.cf * (P.TB - c.risk) / P.BASE[c.ind]);
    if (P.AUTO_PB && c.st !== 'M') { const v = intrinsic(c, P); c.v0 = v; c.pb = Math.max(c.st === 'D' ? 1 - P.PB_D : 1, Math.round(P['A_' + c.st] * v / P.BASE[c.ind])); }
    c.pb += { S: P.PB_S, G: P.PB_G, M: P.PB_M, D: P.PB_D }[c.st] + (c.st === 'D' ? 0 : c.ind === 'C' ? P.PB_C : (P['PB_' + c.ind] || 0)) + (c.uni ? P.PB_UNI : 0)
    c.pb += P['PB_' + c.ind + c.st] || 0;
    c.muted = { ...c, sid: '', stype: '', muted: null };
    return c;
  });
}

// id, 名字, 英文, 费用, 张数, 文本
export const DRIVERS = [
  ['margin', '提升利润率', 'Operating margin', 8, 4, '一家成熟期或衰退期公司放 1 个效率标记。'],
  ['scale', '规模效应', 'Economies of scale', 8, 3, '一家初创期或成长期公司放 1 个效率标记。'],
  ['wacc', '优化资本结构', 'Cost of capital', 6, 3, '一家公司风险 −1。'],
  ['moat', '护城河', 'Moat', 10, 2, '一家公司风险 −1，并放 1 个护城河标记：宏观牌不会给它放减值标记。'],
  ['rnd', '研发突破', 'R&D breakthrough', 0, 3, '你的一家初创期或成长期公司今年的再投资不用付。'],
  ['syn', '协同效应', 'Synergy', 10, 2, '你有配套关系的两家公司各放 1 个效率标记。'],
  ['restr', '重组', 'Restructuring', 15, 2, '一家衰退期公司移除所有减值标记，并放 1 个已重组标记：此后不再衰退，终值按现金流算。'],
  ['norm', '正常化盈利', 'Normalized earnings', 4, 2, '一家公司移除 1 个减值标记。'],
  ['wc', '释放营运资本', 'Working capital', 0, 2, '每拥有 1 家公司，得 2 现金。'],
  ['div', '特别分红', 'Special dividend', 0, 2, '你的一家成熟期或衰退期公司立即付给你一次当前现金流。'],
  ['dd', '尽职调查', 'Due diligence', 0, 2, '从牌库抽 2 张牌。'],
  ['ctrl', '控制权溢价', 'Control premium', 0, 2, '出售的同时打出：按高一格的行业倍数读售价。'],
  ['illiq', '流动性折价', 'Illiquidity discount', 0, 2, '收购的同时打出：价格减去该公司的定价基数。'],
  ['raid', '恶意收购', 'Hostile takeover', 0, 3, '做「收购」时打出，代替从手牌买公司：对别的玩家一家成熟期或衰退期公司报价。只有它所在行业的倍数低于基准时才能打。'],
  // 研究报告：每个行业一张，每局随机 REPORTS 张进牌库
  ['short', '做空报告', 'Short report', 0, 6, '做「调研」时不拿牌，改为把它背面朝上打出，宣布做空这个行业并押注，别人可以跟着押。年底翻开：这个行业的倍数降 2 格，押注的人都从银行赢钱。之后它移出游戏。'],
  ['long', '买入评级', 'Buy rating', 0, 6, '做「调研」时不拿牌，改为把它背面朝上打出，宣布做多这个行业并押注，别人可以跟着押。年底翻开：这个行业的倍数升 2 格，押注的人都从银行赢钱。之后它移出游戏。'],
];
export function drivers(P = P0) {
  const L = [];
  for (const [id, name, en, cost, n, text] of DRIVERS) { if (id === 'short' || id === 'long') continue; for (let i = 0; i < n; i++) L.push({ k: 'dr', id, n: name, cost }); }
  if (P.F_REP) for (const ind of IND) { L.push({ k: 'dr', id: 'rep', n: '做空报告', cost: 0, ind, dir: -1 }); if (P.F_REP !== 2) L.push({ k: 'dr', id: 'rep', n: '买入评级', cost: 0, ind, dir: 1 }); }
  return L;
}

// deck E 经济牌 / I 行业牌；app 风险偏好：1 追捧，-1 避险；now 翻开时行业倍数的变化；base 从此行业基准的变化
export const MACROS = [
  { id: 'hike', deck: 'E', app: -1, name: '加息', en: 'Interest rate hike', now: { all: -1 }, neg: 1, tnow: '所有行业倍数 −1。今年每个债务标记多付 2 利息。', tlast: '进入高利率：每个债务标记每年多付 1 利息，直到翻出「降息」。' },
  { id: 'cut', deck: 'E', app: 1, name: '降息', en: 'Interest rate cut', now: { all: 1 }, tnow: '所有行业倍数 +1。今年发债多得 6 现金。', tlast: '进入低利率：每个债务标记每年少付 1 利息，直到翻出「加息」。' },
  { id: 'infl', deck: 'E', app: 0, name: '通货膨胀', en: 'Inflation', now: { R: 2, C: -1 }, neg: 1, tnow: '资源 +2，消费 −1。今年打出驱动牌的费用 +2。', tlast: '没有长期影响。' },
  { id: 'tax', deck: 'E', app: 0, name: '减税', en: 'Tax cut', now: {}, tnow: '今年每家成熟期公司现金流 +2。', tlast: '投资抵免：所有人每家公司每年的再投资 −2，最低 1。' },
  { id: 'recess', deck: 'E', app: 0, name: '经济衰退', en: 'Recession', now: { I: -2, C: -1, R: -1 }, neg: 1, tnow: '制造 −2，消费 −1，资源 −1。制造业和资源业公司今年为正的现金流减半，向下取整。', tlast: '没有长期影响。' },
  { id: 'panic', deck: 'E', app: -1, name: '市场恐慌', en: 'Market panic', now: { all: -2 }, neg: 1, tnow: '所有行业倍数 −2。每家风险不低于 2 且现金流为正的公司今年 −2。', tlast: '没有长期影响。' },
  { id: 'calm', deck: 'E', app: 0, name: '风平浪静', en: 'Calm year', now: {}, tnow: '没有影响。', tlast: '没有长期影响。' },
  { id: 'steady', deck: 'E', app: 0, name: '平稳增长', en: 'Steady growth', now: {}, tnow: '今年每家现金流为正的公司 +1。', tlast: '没有长期影响。' },
  { id: 'bull', deck: 'E', app: 1, name: '牛市', en: 'Bull market', now: { all: 1 }, tnow: '所有行业倍数 +1。今年增发多得 4 现金。', tlast: '没有长期影响。' },
  { id: 'credit', deck: 'E', app: -1, name: '信贷紧缩', en: 'Credit crunch', now: { F: -2 }, neg: 1, tnow: '金融 −2。今年不能发债；每家现金流为正的金融业公司今年 −2。', tlast: '没有长期影响。' },
  { id: 'bubble', deck: 'E', app: 1, name: '泡沫', en: 'Bubble', now: { T: 3, H: 1 }, tnow: '科技 +3，医药 +1。', tlast: '没有长期影响。' },
  { id: 'burst', deck: 'E', app: -1, name: '泡沫破裂', en: 'Bubble bursts', now: { T: -3, H: -1 }, neg: 1, tnow: '科技 −3，医药 −1。每家现金流为负的公司今年多付 2。', tlast: '没有长期影响。' },
  { id: 'techup', deck: 'I', app: 1, name: '技术突破', en: 'Breakthrough', now: { T: 2 }, base: { T: 1 }, tnow: '科技 +2。每家科技业公司今年现金流 +2。', tlast: '科技业基准 +1。' },
  { id: 'techshift', deck: 'I', app: 0, name: '技术换代', en: 'Technology shift', now: { T: -1 }, base: { T: -1 }, neg: 1, tnow: '科技 −1。', tlast: '科技业基准 −1；每家没有护城河的科技业成熟期公司放 1 个减值标记。' },
  { id: 'aging', deck: 'I', app: 0, name: '老龄化', en: 'Aging population', now: { H: 2 }, base: { H: 1 }, tnow: '医药 +2。每家医药业公司今年现金流 +2。', tlast: '医药业基准 +1。' },
  { id: 'cliff', deck: 'I', app: -1, name: '集中采购', en: 'Price controls', now: { H: -2 }, base: { H: -1 }, neg: 1, tnow: '医药 −2。', tlast: '医药业基准 −1；每家医药业成熟期公司拿掉 1 个专利标记。' },
  { id: 'consume', deck: 'I', app: 1, name: '消费升级', en: 'Consumer upgrade', now: { C: 2 }, base: { C: 1 }, tnow: '消费 +2。每家消费业公司今年现金流 +2。', tlast: '消费业基准 +1。' },
  { id: 'downtrade', deck: 'I', app: -1, name: '消费降级', en: 'Trading down', now: { C: -2 }, base: { C: -1 }, neg: 1, tnow: '消费 −2。每家现金流为正的消费业公司今年 −2。', tlast: '消费业基准 −1。' },
  { id: 'upgrade', deck: 'I', app: 1, name: '产业升级', en: 'Industrial upgrade', now: { I: 2 }, base: { I: 1 }, tnow: '制造 +2。每家制造业公司今年现金流 +2。', tlast: '制造业基准 +1。' },
  { id: 'trade', deck: 'I', app: -1, name: '贸易摩擦', en: 'Trade friction', now: { I: -2 }, base: { I: -1 }, neg: 1, tnow: '制造 −2。每家现金流为正的制造业公司今年 −2。', tlast: '制造业基准 −1。' },
  { id: 'finopen', deck: 'I', app: 1, name: '金融开放', en: 'Financial opening', now: { F: 2 }, base: { F: 1 }, tnow: '金融 +2。每家金融业公司今年现金流 +2。', tlast: '金融业基准 +1。' },
  { id: 'regulate', deck: 'I', app: 0, name: '金融监管', en: 'Financial regulation', now: { F: -1 }, base: { F: -1 }, neg: 1, tnow: '金融 −1。', tlast: '金融业基准 −1；此后放债务标记的门槛提高 2 点：每 8 点现金流才能放 1 个（杠杆派每 7 点）。' },
  { id: 'boom', deck: 'I', app: 0, name: '大宗商品繁荣', en: 'Commodity boom', now: { R: 2 }, base: { R: 1 }, tnow: '资源 +2。每家现金流为正的资源业公司今年 +4。', tlast: '资源业基准 +1。' },
  { id: 'carbon', deck: 'I', app: 0, name: '碳税', en: 'Carbon tax', now: { R: -2 }, base: { R: -1 }, neg: 1, tnow: '资源 −2。', tlast: '资源业基准 −1；每家没有护城河的资源业公司放 1 个减值标记。' },
  { id: 'ai', deck: 'I', app: 1, name: '人工智能浪潮', en: 'AI wave', now: { T: 2, I: 1 }, tnow: '科技 +2，制造 +1。每家提供「算力」的公司今年现金流 +2。', tlast: '没有长期影响。' },
  { id: 'pandemic', deck: 'E', app: -1, name: '疫情', en: 'Pandemic', now: { H: 2, C: -2 }, neg: 1, tnow: '医药 +2，消费 −2。每家医药业公司今年现金流 +2；每家现金流为正的消费业公司今年 −2。', tlast: '没有长期影响。' },
  { id: 'energy', deck: 'E', app: 0, name: '能源危机', en: 'Energy crisis', now: { R: 2, I: -1 }, neg: 1, tnow: '资源 +2，制造 −1。每家需要「能源」的公司今年现金流 −2。', tlast: '没有长期影响。' },
  { id: 'stimulus', deck: 'E', app: 1, name: '财政刺激', en: 'Fiscal stimulus', now: { I: 1, C: 1 }, tnow: '制造 +1，消费 +1。每家制造业、消费业公司今年现金流 +2。', tlast: '没有长期影响。' },
  { id: 'supply', deck: 'E', app: -1, name: '供应链中断', en: 'Supply chain disruption', now: { I: -1, T: -1 }, neg: 1, tnow: '制造 −1，科技 −1。今年所有外购费翻倍。', tlast: '没有长期影响。' },
  { id: 'ipo', deck: 'E', app: 1, name: '上市潮', en: 'IPO boom', now: { F: 1, T: 1 }, tnow: '金融 +1，科技 +1。今年出售初创期、成长期公司多得 6 现金。', tlast: '没有长期影响。' },
];
// 六格轨道（3、5、7、9、11、13）：宏观牌的倍数变化按格算，普通事件 1 格，大事件 2 格
for (const m of MACROS) {
  if (Object.keys(m.now).length) {
    const i = m.tnow.indexOf('。'), big = m.id === 'panic';
    m.tnow = m.tnow.slice(0, i).replace(/([+−])(\d)/g, (s, sg, n) => sg + (big ? n : Math.ceil(n / 2)) + ' 格') + m.tnow.slice(i);
    if (!big) for (const k in m.now) m.now[k] = Math.sign(m.now[k]) * Math.ceil(Math.abs(m.now[k]) / 2);
  }
  m.tlast = m.tlast.replace(/基准 ([+−])1/, '基准 $11 格');
}


// 理念板块：每块两面，[代号, 名字, 英文, 加成, 放弃]
export const TILES = [
  { id: 'fin', name: '融资之道', sides: [['L', '杠杆派', 'Leverage', '每年少付 2 点债务利息，每 5 点现金流就能放 1 个债务标记，每次发债多得 3 现金。', '不能增发。'], ['E', '股权派', 'Equity', '每次增发多得 6 现金。', '不能发债；已有的债务照常付息，仍可还债。']] },
  { id: 'pick', name: '选股之道', sides: [['G', '成长派', 'Growth', '每家公司每年的再投资 −4，最低 1。', '不能收购衰退期公司。'], ['V', '价值派', 'Value', '收购成熟期公司价格 −8，衰退期公司 −6。', '不能收购初创期公司。']] },
  { id: 'val', name: '估值之道', sides: [['N', '内在价值派', 'Intrinsic value', '安全边际：行业倍数不高于基准时收购，价格减去该公司的定价基数。', '没有。'], ['K', '市场定价派', 'Relative valuation', '任何时候退出后，都可以立即从手牌收购一家公司。', '终局按市场价计分：现金流 × 行业倍数，不看风险。']] },
  { id: 'port', name: '持仓之道', sides: [['FOC', '集中派', 'Concentration', '你自己的公司配套的每个需要多给 2。', '持仓上限 −1。'], ['DIV', '分散派', 'Diversification', '持仓上限 +1。', '你的外购费翻倍。']] },
  { id: 'pace', name: '节奏之道', sides: [['LONG', '长线派', 'Buy and hold', '终局时，持有满 4 次财年结算的公司每家多得 15 分。', '不能出售公司，只能清算。'], ['SHORT', '短线派', 'Trading', '每次出售多得 6 现金；新买的公司没有锁定期。', '每家公司每年的再投资 +3。']] },
  { id: 'cycle', name: '时机之道', sides: [['CON', '逆向派', 'Contrarian', '收购行业倍数低于基准的公司，价格 −14。', '不能收购行业倍数比基准高 2 格或更多的公司。'], ['MOM', '顺势派', 'Momentum', '收购行业倍数高于基准的公司后，立即得 8 现金。', '不能收购行业倍数低于基准的公司。']] },
  { id: 'ops', name: '经营之道', sides: [['ACT', '主动派', 'Active ownership', '每次经营多打 1 张驱动牌；驱动牌费用 −2，最低 0。', '每次经营只能发动 1 家公司的主动技能。'], ['PAS', '被动派', 'Passive ownership', '没有做「经营」的年份，财年结算得 10 现金。', '驱动牌费用 +2。']] },
  { id: 'pay', name: '回报之道', sides: [['DVD', '分红派', 'Dividends', '每年财年结算多得 4 现金。', '手牌上限 −2。'], ['CMP', '复利派', 'Compounding', '每年你付的一笔再投资 −12。', '不能回购。']] },
];

// 第四版的三种奖励：代号, 名字, 牌上的一句话
export const REWARDS = [
  ['premium', '溢价收购', '收购时可以直接买公开市场上的公司，价格高读一格。'],
  ['rotation', '资产轮动', p => `退出后可以立刻收购一家，多付 ${p.ROTATE_CASH}。`],
  ['combo', '组合经营', p => `经营时驱动牌不限张数，超出的每张多付 ${p.COMBO_CASH}。`],
];
const CN = ['零', '一', '二', '三', '四'];
// 代号, 对应的奖励, 名字, 条件
export const MS = [
  ['tripod', 'premium', '三足鼎立', p => `你有 ${p.N_TRIPOD} 家公司，分属 ${p.N_TRIPOD} 个不同行业。`],
  ['cashcow', 'premium', '造血', p => `你所有公司的当前现金流合计不少于 ${p.N_FLOW}，且没有亏损的公司。`],
  ['chain', 'premium', '产业链', p => `你的公司之间有 ${p.N_CHAIN} 个由自己配套的需要。`],
  ['exits', 'rotation', '退出老手', p => `你有至少 ${p.N_EXITS} 个退出标记，且现在持有至少 ${p.N_EXITHOLD} 家公司。`],
  ['clean', 'rotation', '轻装', p => `你有至少 ${p.N_CLEAN} 家公司，上面没有债务标记，也没有稀释标记。`],
  ['cycle', 'rotation', '全周期', p => `你的公司覆盖初创、成长、成熟、衰退四个阶段里的${CN[p.N_STAGES]}个。`],
  ['lean', 'combo', '提效', p => `你的公司上合计有 ${p.N_EFF} 个效率标记。`],
  ['raised', 'combo', '养成', '你现在持有一家在你手里升过级的公司。'],
  ['ballast', 'combo', '压舱石', p => `你有 ${p.N_SAFE} 家风险不高于 ${p.N_SAFERISK} 的公司，龙头联动减掉的风险不算。`],
];

// 龙头：名字, 英文, 行业, 需要, 提供, 联动名, 联动管哪些公司（industry 同行业，chain 有配套关系的）, 联动加多少现金流, 减多少风险, 牌面文字
export function flagships(P = P0) {
  const same = ind => `你其他${IND_NAME[ind]}业公司`;
  const cash = ind => `${same(ind)}的当前现金流各 +${P.FLAG_LINK}。`;
  const guard = ind => `${same(ind)}的风险各 −${P.FLAG_CALM}，当前现金流各 +${P.FLAG_GUARD}。`;
  const chain = `给它配套、或由它配套的你的公司，当前现金流各 +${P.FLAG_LINK}。`;
  return [
    ['天穹云', 'Skyvault Cloud', 'T', '', 'compute', '平台', 'industry', false, cash('T')],
    ['济世医药', 'Jishi Pharma', 'H', '', 'rnd', '护城河', 'industry', true, guard('H')],
    ['万家零售', 'Wanjia Retail', 'C', '', '', '渠道', 'industry', false, cash('C')],
    ['东方重装', 'Eastern Heavy Industries', 'I', 'parts,ore', 'equip', '链主', 'chain', false, chain],
    ['汇通银行', 'Huitong Bank', 'F', '', 'capital', '信用', 'industry', true, guard('F')],
    ['北方能源', 'Northern Energy', 'R', '', 'energy,ore', '链主', 'chain', false, chain],
  ].map(([n, en, ind, needs, prov, link, scope, calms, text]) => ({
    n, en, ind, link, scope, calms, text,
    needs: needs ? needs.split(',') : [], prov: prov ? prov.split(',') : [],
  }));
}

// ---- 输出给规则文档用的表 ----
function path(c) {
  if (!c.d1 && !c.d2) return '—';
  const s = [];
  for (let k = 0; k < c.d1 + c.d2; k++) s.push((c.st === 'S' && k === c.d1 ? '｜ ' : '') + (c.cf + c.gains[k] - c.cost));
  return s.join(' → ') + ' ⇒ ' + (c.cf + c.gains[c.d1 + c.d2]);
}
const el = a => a.length ? a.map(e => ELEM[e]).join('、') : '—';
export function mdCompanies(P = P0) {
  const out = [];
  for (const ind of IND) {
    out.push(`### ${IND_NAME[ind]}业（基准 ×${P.BASE[ind]}）`, '', '| 公司 | 阶段 | 需要 | 提供 | 现金流 | 风险 | 再投资 | 每年净额 ⇒ 养成后 | 定价基数 | 清算 | 收购时 | 技能 |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const c of companies(P).filter(x => x.ind === ind).sort((u, w) => 'SGMD'.indexOf(u.st) - 'SGMD'.indexOf(w.st))) {
      const ty = { H: '持有时', A: '主动', X: '离场时' }[c.stype];
      out.push(`| ${c.n}${c.uni ? '（独角兽）' : ''} | ${STAGE_NAME[c.st]} | ${el(c.needs)} | ${el(c.prov)} | ${c.cf} | ${c.risk} | ${c.cost || '—'} | ${path(c)} | ${c.pb} | ${c.liq} | ${ACQ[c.acq][0]} | **${c.sname}**（${ty}）：${c.stext} |`);
    }
    out.push('');
  }
  return out.join('\n');
}
export function mdMacros(deck) {
  const out = ['| 宏观牌 | 风险偏好 | 今年 | 从此 |', '|---|---|---|---|'];
  for (const m of MACROS.filter(z => !deck || z.deck === deck)) out.push(`| **${m.name}** ${m.en} | ${m.app > 0 ? '追捧' : m.app < 0 ? '避险' : '正常'} | ${m.tnow} | ${m.tlast} |`);
  return out.join('\n');
}
export function mdTiles() {
  const out = ['| 板块 | 一面 | 加成 | 放弃 |', '|---|---|---|---|'];
  for (const t of TILES) for (const s of t.sides) out.push(`| ${t.name} | **${s[1]}** ${s[2]} | ${s[3]} | ${s[4]} |`);
  return out.join('\n');
}
export function mdDrivers() {
  const out = ['| 驱动牌 | 张数 | 费用 | 效果 |', '|---|---|---|---|'];
  for (const x of DRIVERS) { out.push(`| **${x[1]}** ${x[2]} | ${x[4]} | ${x[3]} | ${x[5]} |`); }
  return out.join('\n');
}
export function mdMs(P = P0) {
  const out = ['| 里程碑 | 条件 |', '|---|---|'];
  for (const m of MS) out.push(`| **${m[2]}** | ${typeof m[3] === 'function' ? m[3](P) : m[3]} |`);
  return out.join('\n');
}
export function mdTraits() {
  const cs = companies(), out = ['| 行业 | 链上的位置 | 提供的要素 | 行业特性 |', '|---|---|---|---|'];
  const pos = { R: '源头', I: '中间', T: '中间', F: '中间', H: '终点', C: '终点' };
  for (const i of ['R', 'I', 'T', 'F', 'H', 'C']) { const pv = [...new Set(cs.filter(c => c.ind === i).flatMap(c => c.prov))]; out.push(`| ${IND_NAME[i]} | ${pos[i]} | ${i === 'H' ? '研发（只在医药业内部用）' : el(pv)} | **${TRAITS[i][0]}**：${TRAITS[i][1]} |`); }
  return out.join('\n');
}
export function mdAcq() {
  const cs = companies(), out = ['| 效果 | 内容 | 张数 |', '|---|---|---|'];
  for (const [k, v] of Object.entries(ACQ)) out.push(`| **${v[0]}** | ${v[1]} | ${cs.filter(c => c.acq === k).length} |`);
  return out.join('\n');
}
if (process.argv[1] && process.argv[1].endsWith('design.mjs')) {
  const w = process.argv[2];
  const f = { companies: mdCompanies, macro: () => mdMacros(), eco: () => mdMacros('E'), ind: () => mdMacros('I'), tiles: mdTiles, drivers: mdDrivers, ms: mdMs, traits: mdTraits, acq: mdAcq }[w];
  if (f) console.log(f());
  else {
    const cs = companies();
    const cnt = k => cs.reduce((a, c) => (a[c[k]] = (a[c[k]] || 0) + 1, a), {});
    const sup = {}, dem = {}; for (const c of cs) { for (const e of c.prov) sup[e] = (sup[e] || 0) + 1; for (const e of c.needs) dem[e] = (dem[e] || 0) + 1; }
    console.log(cs.length, cnt('ind'), cnt('st'), cnt('stype'), cnt('acq'), new Set(cs.map(c => c.sid)).size, new Set(cs.map(c => c.n)).size, drivers().length, MACROS.length);
    console.log('提供', sup, '需要', dem, '独角兽', cs.filter(c => c.uni).map(c => c.n).join(' '));
    for (const i of IND) console.log(i, cnt.call(null, 'st') && ['S', 'G', 'M', 'D'].map(s => s + cs.filter(c => c.ind === i && c.st === s).length).join(' '));
  }
}

# Three new mechanisms: research reports, sale inquiry, bankruptcy reorganization

The rules are in `docs/v3-rules.txt` (Chinese, exported from the owner's rules doc on
2026-12-29). Where this file and the rulebook differ on a rule, the rulebook wins; tell
the reviewer. This file says how the rules map to the engine, the computer players and
the client, and gives the Chinese texts to copy verbatim.

Rulebook sections to read first, in full:

- Section 9 「研究报告：起手和跟」, and in section 15 the list under 「竞购和研究报告」.
- Section 8: 「退出」 with 「出售询价」, and 「破产重组」; in section 15 the list under
  「出售询价和破产重组」.
- Section 3 setup step 3, section 7 (what moves a multiple, and the paragraph on what
  moves it after the end is triggered), section 12 first sentence, section 13 「终局」,
  section 14 (scoring: −30 per reorganization marker).

Everything already built keeps working: the approved layout (`docs/v3-layout.md`), the
selection mode (`docs/v3-select.md`), the tile cards (`docs/v3-tiles.md`), the rules of
the road in `docs/v3-ui.md`. No text inputs anywhere. Panels do not compute outcomes for
the player. Short functions, small components, no long function that mutates a shared
object.

## 1. Research reports

### 1.1 Data and setup

- Twelve new driver cards: for each of the six industries one 做空报告 (Short report) and
  one 买入评级 (Buy rating). Add them to `scripts/v3/design.mjs`, regenerate with
  `scripts/v3/gen-data.mjs`; never edit generated files by hand. Two new driver types
  (`short`, `long`), cost 0, six copies each, each copy carrying its industry. Card text:
  - 做空报告: 「做「调研」时不拿牌，改为把它背面朝上打出，宣布做空这个行业并押注，别人可以跟着押。年底翻开：这个行业的倍数降 2 格，押注的人都从银行赢钱。之后它移出游戏。」 (reworded 2026-12-29 at the owner's request; the label above the text reads 调研时打出)
  - 买入评级: 「做「调研」时不拿牌，改为把它背面朝上打出，宣布做多这个行业并押注，别人可以跟着押。年底翻开：这个行业的倍数升 2 格，押注的人都从银行赢钱。之后它移出游戏。」
  A card's name on the table includes its industry: 「科技 做空报告」, 「医药 买入评级」.
- Setup: shuffle the twelve with the game's own rng, put three into the driver deck with
  the 34 other driver cards (deck of 37), keep the other nine in a field that is never
  sent to any browser and never drawn. Which three are in play is hidden from everyone.
- A report in hand is an ordinary hand card: it counts toward the hand limit, can be
  discarded, and can be put face down like any other card. It cannot be played in 经营,
  with an acquisition or with an exit. A real report that was revealed is out of the
  game and never reshuffled; a report that is discarded from hand goes to the driver
  discard pile and can come back.
- Parameters in `params` (via `design.mjs`): stakes 4, 8, 12; 12 cash per cell; 2 extra
  cells for a real report; opener's bonus +1 on the head count; a fooled follower loses
  one half; the opener of a fake loses one half, one quarter in a two-player game;
  three reports in play.

### 1.2 Opening (起手)

A third way to use the 调研 action. New turn action:
`{ kind: 'openReport', cardId, industry, direction: 'short' | 'long', stake: 4 | 8 | 12 }`.

Legal when all hold: it is your turn and 调研 is unused; `cardId` is in your hand (any
card, company cards included); you have at least `stake` cash; nobody has opened a card of
this direction this year (one short and one long per year, by anyone; the same player may
open one of each in different turns only if they still have 调研, which they will not, so in
practice one per player per year); the industry's multiple is not at ×3 for a short or at
×13 for a long.

Effect: claims the 调研 slot and closes the action (no cards are taken, no bidding, 投研
and any other "when you research" effect do not apply). The card leaves the hand and lies
face down on the report. The stake leaves the opener's cash and lies on the report. Then
the multiple moves (1.4) and the others are asked (1.3).

Opening counts as having done 调研 for anything that asks. It is not "playing a driver
card": no cost, 被动派's +2 does not apply, nothing that reacts to a played card fires.

In the one last action after the end of the game is triggered, opening is **not** allowed
(`openReport` is not among the options).

### 1.3 Following (当场跟)

New decision `{ kind: 'follow', playerIndex, reportIndex, queue }`, created for every
other player clockwise from the opener's left. Answer:
`{ kind: 'follow', amount: null | 4 | 8 | 12 }`. A player who cannot pay 4 is passed over
without being asked. Each player answers once; nobody can add money later; the opener
cannot follow their own card. Following is not an action and uses no disc.

Because the others answer at once, opening cannot be taken back: treat it exactly like
`researchMarket` for confirmation, checkpoint and undo.

### 1.4 The multiple

All money on one report is pooled, the opener's included. Every full 12 moves the
industry's multiple one cell in the report's direction at once (down for a short, up for
a long). Keep two counts on the report: the cells its money calls for
(`floor(total / 12)`) and the cells the multiple really moved (`moved`), which is smaller
when the track's end was reached; cells beyond the end are lost. Use the engine's existing
way of moving a multiple so that ends, logs and "after the trigger nothing moves" are
handled in one place.

### 1.5 Year-end reveal

At the very start of fiscal settlement, before step 1, turn over every open report in the
order they were opened; settle one fully before the next. In the year the end of the game
is triggered the reveal does not wait: it happens at the moment of the trigger, before the
other players take their last actions (section 13). That reveal is the last thing that
moves a multiple; it must move it even though the trigger is already set.

- Real (the card is a report whose industry and direction are the ones claimed): the
  multiple moves 2 more cells in its direction (stopping at the end). Stakes are not
  returned. Each follower receives
  from the bank `own stake × N`; the opener receives `own stake × (N + 1)`; `N` is the
  number of players with money on the card, opener included. The card is removed from the
  game and listed publicly. Only a report settled as real leaves the game; a report shown
  as a fake (wrong industry or direction) is an ordinary card again.
- Fake (anything else, including a report of another industry or direction): the multiple
  moves back by `moved` cells (stopping at an end), whatever happened to it in between.
  Each follower gets half their stake back; the other half goes to the opener. The opener
  gets half their own stake back and the other half goes to the bank; in a two-player game
  the opener gets three quarters back. The card returns to the opener's hand (before the
  hand-limit discard of step 10).

Write one log line per report that says what the card was, what the multiple did and who
received what, for example
「翻开林的牌：真的科技做空报告。科技倍数再降 2 格。林收 60，周收 48。」 and
「翻开林的牌：假的，是提升利润率。科技倍数回升 3 格。周被骗走 6；林退回 6，收下 6。」

### 1.6 Other rules that touch it

- Money on a report is nobody's cash until the reveal: it cannot pay for anything, does
  not count for milestones or in the live score. One exception: for bankruptcy
  reorganization (section 3) a player's own money on reports is added back to their cash,
  both for the condition and for the top-up to 90.
- Money and cards coming back at a reveal arrive before step 1 of the settlement.
- The driver discard pile is face down; no view shows which cards are in it.
- A face-down card is not a hand card: it does not count toward the hand limit and
  bankruptcy reorganization does not discard it. The opener's stake and card stay on the
  table if the opener reorganizes.
- The view: everyone sees each open report's opener, industry, direction, every stake and
  the cells moved. Only the opener is sent the id of the face-down card. Spectators are
  sent no card id. The nine boxed reports are sent to nobody.
- Tests must cover: every legality condition; pooling and cell movement including a track
  end; real and fake payouts for 1, 2, 3 and 4 people on a card; the two-player quarter;
  a fake walking back after another effect moved the multiple; reveal order with two
  cards; the reveal at the moment of the trigger (multiples move, last actions afterwards
  move nothing, no opening in a last action); the view hiding the card; nothing about
  the boxed reports leaking; save and load of a room with open reports; a room saved
  before this change still loads (missing fields get defaults).

### 1.7 Computer players

Port a simple version of the simulation's logic (`/home/claude/tv2/sim.mjs`: `bel3`,
`moveGain`, `followChoice`, `expectFollow`, `candPos3`; read them, do not import them).
Use only what that player can see: the public table and its own hand.

- Opening: a bot that holds a report whose industry can still move opens it when 调研 is
  free, staking 12 if it can. A bot without one sometimes bluffs: when a moved multiple
  would help what it is about to do this year (a purchase or hostile takeover in that
  industry is cheaper after a short; a sale or equity issue is richer after a long) and
  the expected money from followers makes it worth giving up its research. Bluffs should
  clearly outnumber real openings over many games, as in the simulation (about three fakes
  to one real).
- Following: estimate the chance the card is real (start near 0.3 in a four-player game,
  0.35 with three, 0.5 with two; lower it when the bot itself holds that very report, to
  0; raise it a little for each earlier follower; lower it when the opener visibly gains
  from the move), then follow with the largest affordable stake when the expected value
  (`b × stake × (N − 1) − (1 − b) × stake / 2`, plus what the extra cells are worth to the
  bot's own plans) is positive, where `N` is the head count it expects.
- Keep bot moves deterministic for a given state, as today.
- Check with a bot-only batch (at least 100 four-player games, 50 three-player, 50
  two-player, fixed seeds): no crash, every game finishes, openings happen in most games,
  both real and fake cards occur, followers occur, and report how often.

### 1.8 Client

1. **调研 selection mode** gets a third plain button in the bar, 「起手发报告」, shown only
   when `options` contains an `openReport`. Tapping it switches the bar to the opening
   mode:
   - prompt line: 「起手：点一张手牌扣出去，再选方向、行业和押多少」;
   - every hand card pulses and can be picked (the usual overlay with the check mark);
   - three rows of chip buttons, each row a single choice: 方向 「做空」「做多」; 行业
     「科技」「医药」「消费」「制造」「金融」「资源」 in the industries' colours; 押
     「4」「8」「12」. A chip is enabled only when some option matches the choices made so
     far; never re-derive legality;
   - one confirm button, enabled when the selection matches exactly one option, labelled
     「起手：做空科技，押 12」;
   - 「返回」 goes back to the 调研 mode, 「取消」 leaves selection mode.
   The move cannot be taken back once sent; use the same confirm-first step as research
   from the market.
2. **Follow decision** panel, modelled on `Bidding.tsx`:
   - heading 「{name} 扣了一张牌，说是{industry}的{做空报告|买入评级}。跟不跟？」 with a help
     mark on topic `report`;
   - the stakes so far as a short list: 「{name}（起手）押 12」, 「{name} 跟 8」, then
     「牌上一共 {total}，{industry}倍数现在 ×{multiple}」; 「你有 {cash} 现金。每人只答一次。」;
   - buttons 「跟 4」「跟 8」「跟 12」 (disabled when the option is missing) and 「不跟」.
   - No payoff arithmetic.
   - Everyone else sees the usual waiting line: 「等 {name} 决定跟不跟」.
3. **Multiple track**: on an industry's row, one badge per open report: a small face-down
   card with ▼ (short) or ▲ (long) and the total on it. Tapping the badge opens a popup:
   title 「扣着的报告」; who opened it, the direction and industry, each stake, the total,
   how many cells it has moved so far; for the opener only 「你扣的是：{card name}」; below
   that the `report` help text. Under the track, when any real report has been revealed,
   one line 「已翻出的真报告：科技做空、消费买入」.
4. **Player block**: a chip 「押 {sum}」 while that player has money on reports; tapping it
   opens the same popup for the first such report.
5. **Hand**: the two report card kinds are drawn as driver cards with their own simple
   illustrations in the style of `driverArt.ts` (a falling line for 做空报告, a rising line
   for 买入评级), with the industry's colour and name on the card. In 经营 they are greyed
   out like any card that cannot be played.
6. **Reveal**: the log lines of 1.5, in the settlement colour. If the settlement steps
   are shown anywhere as a list, the reveal is the entry before step 1.
7. Help: add the topics in section 4 and link them (`report` from the 调研 button's help,
   from the badge, from the follow panel and from the two card kinds).

## 2. Sale inquiry (出售询价)

### 2.1 Engine

`sell` changes; `liquidate` does not.

1. The seller announces. Compute the **公布价** (the "ask"): everything the bank would pay
   for this sale before debts: sale base × multiple (one cell higher with 控制权溢价, which
   must be played with the announcement), plus 短线派's 6, plus cash an exit skill adds,
   plus 邮路代办's 残值, plus 上市潮's 6. Put this in one pure function and use it for the
   bank sale too, so the two can never differ.
2. Eligible bidders, clockwise from the seller's left: holdings below their own limit; 收购
   unused this year and at least one disc left this year; cash of at least ask + 1; their
   philosophy does not forbid acquiring this company. Ineligible players are passed over
   without being asked. If nobody is eligible, or it is the last action after the end was
   triggered, sell to the bank at once as today.
3. New decision `{ kind: 'offer', playerIndex, seller, cardId, ask, most, queue, offers }`
   where `most = ask + max(10, saleBase × 4)`, capped by the bidder's cash. Answer
   `{ kind: 'offer', amount: number | null }` with `ask < amount ≤ most`. A later offer
   need not beat an earlier one.
4. If there is at least one offer: decision `{ kind: 'pickOffer', playerIndex: seller,
   cardId, ask, offers }`, answer `{ kind: 'pickOffer', buyer: number | null }`. With no
   offer the sale goes to the bank without asking.
5. **To the bank** (`null`): exactly today's sale: the ask is paid, the multiple drops one
   cell, exit marker, exit skill, debts repaid from the proceeds.
6. **To a player**: the buyer pays the offer to the seller; the bank pays nothing. The
   company and its markers go to the buyer, except debt markers (repaid by the seller,
   20 each, from the money received, then discarded) and order markers in both directions
   (returned), handled as in a hostile takeover. The multiple does not move. The buyer's
   disc goes on 收购 now (counts as having acquired this year; one turn fewer). The company
   counts as newly bought by the buyer: lock-up exactly as for a purchase from hand, age
   0, bought this year; no on-acquire effect; no discount of any kind; patents are not
   placed again; the consumer brand-marker cap stays per company. The seller gets **no**
   exit marker. The seller's exit skill still works, and so do 换仓 and 市场定价派's immediate purchase (壳资源 works
   on liquidation only). 交易抽成 pays on a sale to a player too. Dilution markers travel with the company.
7. Final-year cap: the holding remembers the ask. If the game ends this year it scores at
   cost only up to the ask, and 重置成本's "price paid" counts only up to the ask.
8. A buyer does not take a milestone on the seller's turn; only at the end of their own
   next turn, as always.
9. Announcing cannot be taken back once someone else is asked: treat like `researchMarket`.

Tests: the ask for every component; eligibility for each condition; offer range and the
floor of 10; sale to bank equals today's sale; every consequence of a sale to a player
listed above; the final-year cap; no inquiry in the last action; a save made mid-inquiry
loads.

### 2.2 Computer players

A bot offers when the company is worth more to it (its own valuation, `bot/value.ts`)
than the ask by a margin, and then offers the smaller of `most` and what leaves it that
margin. A bot seller takes the highest offer.

### 2.3 Client

- 退出 mode is unchanged: the confirm buttons still read 「出售{name}」 and 「清算{name}」.
  When the sale will ask other players (the option says so; add a flag to the option) the
  confirm-first step says: 「出售{name}：先向其他玩家询价，宣布后不能收回。」
- `offer` panel (bidder), modelled on the bid panel: heading
  「{seller} 要出售「{company}」，公布价 {ask}。要不要加价买下？」 with a help mark on topic
  `saleAsk`; one line 「出价要高于 {ask}，最多 {most}。你有 {cash} 现金。买下要用掉你今年的「收购」。」;
  the earlier offers if any (「{name} 出价 {n}」); the company card (the seller's holding,
  drawn still); `AmountStepper` from `ask + 1` to `most`, button 「出价 {amount}」, button
  「不出价」.
- `pickOffer` panel (seller): heading 「谁买走「{company}」？」; the list of offers; one button
  per offer 「卖给{name}（{amount}）」 and 「按公布价 {ask} 卖给银行」.
- Waiting lines: 「等 {name} 决定出不出价」, 「等 {name} 选买家」.
- Log lines for the announcement, each offer, and the outcome.

## 3. Bankruptcy reorganization (破产重组)

### 3.1 Engine

New turn action `{ kind: 'reorganize' }`, legal when all hold:

- it is your turn, no action begun this turn, and you have a disc left this year;
- you have no companies;
- your cash plus your own money on reports is at most 90; **or** it is above 90 and you can afford none of the company
  cards in the public market or in your hand at the price you would pay for them from hand
  now (philosophy and skill discounts counted, discounts that need a card played not
  counted), a company your philosophy forbids counting as unaffordable;
- it is not the last action after the end was triggered.

Effect, in order:

1. The disc goes on 收购, or if that is used on the first free slot. It does **not** count
   as having done that action (`acquiredThisYear` stays false, and so on).
2. If the second condition was used, log the company cards in the hand by name (they are
   shown to everyone). Discard the whole hand: driver cards and reports to the driver
   discard, company cards to the company discard.
3. If cash plus the player's own money on reports is below 90, the bank adds the
   difference (so cash + money on reports = 90). No seat bonus.
4. Draw company cards one at a time; a card the player cannot afford at its price-strip
   price (no discounts; a forbidden card counts as unaffordable) is discarded; stop at two
   affordable cards, or when deck and discard are exhausted. Decision
   `{ kind: 'reorgBuy', playerIndex, options }` (one or two cards); the player must buy
   one at the price strip: no discount, no on-acquire effect, the multiple does not move,
   lock-up as usual, patents placed as for a founder company, it counts as bought this
   year and is not a founder company. The other card is discarded. With no affordable card
   at all there is no purchase.
5. Draw four driver cards.
6. `player.reorgs += 1`; each is −30 at the end (`REORG_PTS`, `REORG_CASH` in params).
   Show it in the score sheet as its own line and in the live score.

Kept: milestones, exits, tiles, owed money, face-down cards and stakes on reports. No
limit on how often. The turn ends as an ordinary turn (the player can still end the turn
and take a milestone if they meet one).

It draws cards, so it cannot be taken back: confirm first.

Tests: each branch of the condition including the forbidden-company rule and the
last-action ban; the disc placement in both cases; each step of the effect; the draw when
fewer than two affordable cards exist; scoring; repeated use; view and save/load.

### 3.2 Computer players

A bot reorganizes whenever it is legal and it has no company it could buy this turn.

### 3.3 Client

- A button 「破产重组」 in the action bar, shown only while `options` contains
  `reorganize`, after the five action buttons, with a help mark on topic `reorg`.
- Tapping it asks first, with this text and the buttons 「破产重组」 and 「取消」:
  「破产重组：弃掉全部手牌，现金补到 90，翻 2 张公司买 1 张，抽 4 张驱动牌，终局 −30 分。抽牌之后不能撤销。」
- `reorgBuy` panel: the founder panel's look: heading 「破产重组：买下其中一家」, the cards
  with the usual pulse and overlay, one confirm button 「买下{name}」.
- Player block: a chip 「重组 ×{n}」 while `n > 0`, help topic `reorg`.
- Score sheet: a line 「破产重组」 with −30 × n.
- Log lines for each step.

## 4. Help texts (copy verbatim)

`report`: title 「研究报告：起手和跟」, english 「Research report」, related `research`,
`multiple`, `hostile`, `settlement`. Body:

1. 研究报告是对一个行业的倍数下注。一个人扣一张牌起手，说它是某个行业的做空报告或买入评级，其他人当场决定跟不跟。牌到年底才翻开。
2. 真报告很少：12 张报告里每局只有随机 3 张在驱动牌库里，其余 9 张没人看过就放回了盒子。所以扣着的牌多半是假的。
3. 起手：做「调研」行动时不拿任何牌，改成从手里扣一张牌，任何牌都行，选一个行业和方向，押 4、8 或 12 现金。每年做空只能有一个人起手，做多也只能有一个人起手。倍数在 ×3 的行业不能做空，在 ×13 的不能做多。
4. 跟：从起手的人左手边开始，其他人每人答一次：不跟，或者押 4、8、12。答完就结束，之后不能加钱。跟不占行动。
5. 倍数：牌上所有人押的钱加在一起，每满 12，这个行业的倍数马上朝报告的方向走 1 格。
6. 年底翻牌，在财年结算的十步之前；终局被触发的那一年，触发的那一刻就翻。是真报告：倍数再走 2 格；押的钱不退，跟的人从银行拿「自己押的 × 牌上人数」，起手的人拿「自己押的 ×（牌上人数 + 1）」。牌上人数把起手的人也算进去。
7. 是假牌：当场走的格数走回去；每个人押的钱退一半，跟的人另一半归起手的人，起手的人另一半归银行，2 人局里起手的人只亏四分之一；扣的那张牌回到起手的人手里。
8. 押在牌上的钱在翻牌之前不算任何人的现金，也不计入分数。
9. 报告只改变行业倍数，不改变公司的现金流和终值。假牌只要牌上的钱满了 12，今年剩下的回合里倍数就是动了的，这时候做成的买卖年底不会撤销。
10. 终局触发后的最后一个行动里不能起手。

`saleAsk`: title 「出售询价」, related `exit`, `acquire`, `lockup`, `multiple`. Body:

1. 出售公司之前，别的玩家可以加价把它买走。清算不询价。
2. 你宣布出售后，游戏报出公布价：这次卖给银行的话银行会付给你的全部现金，还债之前的数。宣布之后不能收回。
3. 从你左手边开始，其他玩家每人出一次价或者放弃。出价要高于公布价，最多高出「售价基数 × 4」，这个数不到 10 的按 10 算；不必高于前面的人。
4. 能出价的人：持有的公司没到上限，今年的「收购」还没用而且还有圆片没放，现金付得起，自己的理念不禁止收购这家公司。
5. 你选一个出价成交，或者一个都不选，按公布价卖给银行。
6. 卖给玩家：买家把出价付给你，公司和上面的标记归买家，行业倍数不动，你不拿退出标记。买家的圆片放到「收购」格上，今年少一个回合；公司按新买的算，有锁定期，不触发「收购时」效果，折扣都不适用。
7. 卖给银行：你拿公布价，行业倍数 −1 格，拿 1 个退出标记。
8. 两种情况下「离场时」技能都照常生效，公司上的债务都由你先从到手的钱里还掉。
9. 终局触发后的最后一个行动里不询价，直接卖给银行。

`reorg`: title 「破产重组」, english 「Bankruptcy reorganization」, related `acquire`, `exit`,
`scoring`, `founder`. Body:

1. 面前没有公司的玩家可以重新起步，代价是终局扣 30 分。
2. 条件：轮到你时面前没有公司，并且现金不超过 90；或者现金超过 90，但公开市场上和你手牌里的公司一张都买不起。理念禁止你收购的公司当作买不起。你押在报告上的钱按原数算在现金里。
3. 做法：代替这个回合的行动。圆片放在「收购」格上，今年已经用过收购的放在任意一个空格上。
4. 然后依次：弃掉全部手牌；现金不到 90 的补到 90；从公司牌库翻出 2 张买得起的，必须按当前价格买下 1 张；从驱动牌库抽 4 张；拿 1 个破产重组标记，终局 −30 分。
5. 这次买公司和创始公司一样：没有折扣，不触发「收购时」效果，行业倍数不动，锁定期照常。
6. 里程碑、退出标记、理念、欠款、押在报告上的钱都保留。次数没有限制，每次多 1 个标记。
7. 面前还有公司的人要先用「退出」把公司出售或清算掉。终局触发后的最后一个行动里不能破产重组。

Changes to existing topics:

- `research`: the first line becomes 「拿牌的行动，有三种做法。」 and add after the second
  option: 「三是起手发报告：不拿任何牌，扣一张手牌对一个行业做空或做多，见「研究报告」。」;
  add `report` to its related list.
- `exit`: add the line 「出售之前先向其他玩家询价：别人可以加价把公司买走，见「出售询价」。」
  and `saleAsk` to its related list.
- The rules index gets the three new topics.
- Wherever the help says how the driver deck is made up or how many driver cards there
  are, bring it in line with: 34 driver cards plus 3 of the 12 reports.

## 5. Checks before it counts as done

- `tsx run-tests.local.ts` passes; `tsc -p tsconfig.tests.local.json` shows nothing new;
  `tsx scripts/build-client.ts` builds.
- The existing browser scripts still pass (whole games at 1366 × 950 and 390 × 844, tiles,
  help, wrap, layout, reach).
- New browser checks, with screenshots under `shots.local/` named `new-…`: the opening
  mode (nothing chosen, complete), the follow panel, the badge on the track and its popup
  (as the opener and as another player), a reveal in the log for a real and for a fake
  card, the offer panel, the pick-offer panel, the 破产重组 button with its confirmation,
  the reorgBuy panel, the chips in the player block, the score sheet line; each at 1366 ×
  950 and in phone mode at 390 × 844. Use rigged states (a test-only way to load a state,
  as the existing scripts do) where a situation is rare.
- A whole game against bots where the human opens a report at least once, follows at least
  once, sells through an inquiry at least once; no page errors, no console errors.
- The bot-only batch of 1.7 with its numbers.
- Do not commit, push or deploy. Leave `git stash` alone.

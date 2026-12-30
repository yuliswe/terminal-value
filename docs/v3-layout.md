# Table layout redesign (approved design)

The owner approved a design mock for the game table. This document is the
specification for building it in the client. It replaces the current layout
on wide screens and changes what a card shows on every screen.

Nothing in the rules engine or the server changes. This is client work only,
plus whatever the client needs added to `GameView` to show a breakdown that
the engine already computes.

## Reference files (read these first)

All outside the repository, read-only:

- `/home/claude/design-layout/project/Main.dc.html` is the mock, a template
  with inline styles and a script at the bottom that builds the sample data.
  It is the precise source for sizes, colours, paddings and order. Ignore the
  `sc-for` / `sc-if` template tags; read them as loops and conditions.
- `/home/claude/design-layout/project/Other.dc.html` is the same table when it
  is another player's turn and the viewer is looking at that player.
- `/home/claude/design-layout/project/Wide.dc.html` is the same table at
  2200 px wide.
- `/home/claude/design-layout/project/Popups.dc.html` lists which texts moved
  into popups, shows five sample popups and the resource colour legend.
- `/home/claude/design-layout/reference/overview-1366x950.png` is a picture of
  the mock (half scale).
- `/home/claude/design-layout/drivers_art.js` holds the fourteen driver-card
  illustrations as SVG strings keyed by the card's Chinese name.
  `/home/claude/design-layout/reference/driver-art-sheet.png` shows them.
- `/home/claude/design-layout/measure/measure.mjs` is the script that measured
  every card's content height at 172 px wide (see "Card size").

A first attempt at this redesign was rejected and is in `git stash` (stash@{0},
"rejected first one-screen layout"). It shrank cards into "mini cards", which
the owner refused: **no information may be removed from a card to make things
fit.** You may look at it for the app-shell and wide/phone split, but do not
restore its card or sidebar design.

## Goals, in the owner's words

- On a 13-inch iPad in landscape (1366 × ~950 visible) the whole table is on
  one screen without scrolling, with up to six cards in a row: the market, one
  player's companies, the hand, and the side column. The page grows, and
  scrolls, only when a row needs a second line.
- The browser's pull-to-refresh must be off, because it fights with scrolling
  inside the table.
- Rearranging is allowed; reducing information is not.
- Explanatory text that a player only needs to read once goes into popups.

## App shell

- The page scrolls vertically like any page, on every screen. `html, body` have
  `overscroll-behavior: none` (this is what disables pull-to-refresh; also set
  it on any inner scroller as `contain`). (Changed by the owner; at first the
  page never scrolled.)
- Wide layout applies from about 1100 px of width. Below that keep a phone
  layout (stacked sections, vertical scroll inside the app, still no
  pull-to-refresh) that uses the new card design. Phones at 390 px must stay
  fully playable; every action that works today must still work.
- Two columns: the main column on the left and a fixed 288 px side column on
  the right. The main column is at most 1065 px wide (six cards of 172 px, five
  4 px gaps, section padding). On wider screens the pair is centred and the
  margins stay empty. Inside the main column every row is packed to the left;
  nothing is pushed to the far right edge.
- The main column with one line in each row is about 795 px high. The side
  column is sticky at the top and as high as the window, so it stays in view
  while the main column scrolls. It scrolls inside itself when its content is
  taller.

## Main column, top to bottom

1. **Public market** section, tinted light blue (`#e3ecfb`, border `#b4c6ea`).
   Header: title, a "?" help mark, then the counts "公司牌库 N · 驱动牌库 N ·
   弃牌 N". One row of cards.
2. **Companies** section, tinted light green (`#e2f2e7`, border `#a9d2b8`).
   Header: "你的公司" or "<name> 的公司", "?", "n / limit 家", then one chip
   per player (你, then the others). The chip of the player being viewed is
   filled dark. One row of that player's company cards.
3. **Action bar**, only while it is the viewer's turn. Yellow (`#fff3c4`,
   2 px border `#f2b632`), full width of the column, one line: a "轮到你了"
   tag, "现金 N · 今年第 a / b 个行动", the five action buttons (调研 收购 经营
   融资 退出; a used one is greyed with "已用"), a divider, "外购 · n 个", 撤销,
   结束回合, "?". All packed left. When it is not the viewer's turn the bar is
   not rendered at all. Whatever the current UI shows as the waiting state or
   a pending decision for the viewer still needs a place: put decisions that
   the viewer must answer (bids, keep cards, takeover answers, and so on) in
   the same slot as the bar, and keep "waiting for <name>" as a quiet line
   there or in the side column.
   Opening an action shows its form in a panel anchored to the bar (a popover
   or sheet over the table). It must not push the rows down. It is always shown
   at its full length: above the bar when it only fits there, or else below it,
   where a long one makes the page longer.
4. **Hand** section, tinted light beige (`#f6ecd9`, border `#dcc79b`). Header:
   "你的手牌", "?", "n / limit 张". One row of the viewer's hand cards. When
   the viewer is looking at another player this section is not shown (the
   space stays empty). Other players' hands are never shown.

A card row holds six cards at most on every screen (the row itself is capped at 1052 px: six cards and five gaps), so a seventh card in hand starts a second line and the market's twelve cards are two lines of six: companies, then drivers and flagships side by side. Card rows wrap. A card that does not fit on the line starts another one, with
the same 4 px between lines as between cards, and the section grows with it. No
card row scrolls sideways. Six cards fit on a line from 1366 px of width; in
phone mode a line is always six cards, whatever the width of the phone.
The page always keeps the width of its scrollbar (`scrollbar-gutter: stable`), so
nothing moves when it starts to scroll. From 1100 to 1380 px of width the page
and section paddings are smaller (page 2 px, column gap 3 px, sections 1 px), so
that six cards fit at 1366 beside a scrollbar of up to 15 px.
At 1366 with a 15 px scrollbar nothing is left over: 1351 = page 2 + main column 1056
+ gap 3 + side column 288 + page 2, and the main column is six cards and five gaps (1052)
plus the padding and borders of a section (4). Do not add to any of these.
(Changed by the owner; at first every row was one line that scrolled.)

## Side column, top to bottom

1. **Industry multiples**: title "行业倍数" and "?". Six rows, one per
   industry: the industry name on its colour (tapping it opens that industry's
   trait explanation), then the six cells ×3 … ×13. The current cell is dark;
   the baseline cell has a dashed outline.
2. **Year and macro card** (pale yellow box): "年份 y / 10" and a small grey
   "第 n 轮" chip. Then the macro card's name, its English name and "?". Then
   "今年：" with the card's text for this year; if the card changes risk
   appetite, append "风险偏好：避险。" or "风险偏好：追捧。". Then "从此：" with
   its lasting text. When a lasting effect from an earlier year is still in
   force (high or low interest rates, tax credit, regulation and so on), add
   one line "仍在生效：…". When everything is normal that line is absent. Do
   not show "风险偏好正常 · 利率正常".
3. **Milestones**: title and "?". The three face-up milestones side by side in
   three columns, each with its name and its full condition text. Claimed ones
   show who claimed them. No "25 分", no per-player tallies, no "你已满足".
4. **Score track**: small, title and "?".
5. **Players**: one block per player, ordered as today. Each shows rank, name,
   score, then cash, the yearly income with its parts in brackets (see below),
   hand size, exits, milestones "n / 3", the five action slots (used ones filled), and a chip for each
   philosophy side the player has fixed (`docs/v3-tiles.md`). The viewer's own
   block also has the button "投资理念 ›". No text badges (no 你 / 起始 / 行动中 / 正在看). The player whose turn
   it is has a yellow background (`#fff3c4`); the player being viewed has a
   2 px dark border. Tapping a block switches the view to that player.
   **Yearly income** (2026-12-29, replaces the cash-flow and debt-marker figures):
   「收入 47（现金流 35 行业 +6 利息 −3 存款 +9）」. The figure is what the player's
   cash changes by at a fiscal settlement as things stand (steps 1, 2, 3 and 5;
   `yearlyIncome` in `src/v3/income.ts`), and the parts in the brackets add up to
   it: 现金流, 宏观, 行业, 技能, 利息, 外购, 供货, 存款, 理念. The cash flow always
   stands there; the others only while they are not 0. Each part opens a popup that
   lists the companies it comes from and then the rule. Reinvestment is the
   player's choice and is not counted. The number of debt markers is in the 利息
   popup and on the cards.
6. **Log**: whatever height is left, newest lines visible, with the "规则说明"
   link in its header. Tapping the log opens the full log in a popup.

## Switching the view to another player

Tapping a player's block in the side column, or a chip in the companies
header, switches the whole table to that player:

- the companies row shows their companies;
- the hand section is hidden;
- prices on market cards read "他的收购价 N" and are computed for that player;
- need tags on cards reflect that player's supply.

The action bar follows whose turn it is, not who is being viewed: on the
viewer's turn it stays visible while they look at someone else. Tapping "你"
returns to the viewer's own table.

## Card size

Every card, company or driver, in every row, is exactly **172 × 255 px**. The
width does not change with the number of cards in the row.

The height was 214 until 2026-12-29. The owner then asked for the on-acquire effect to
be written out in a box like the skill's, and accepted taller cards for it: with that
box the tallest company card in the owned state (绿洲存储) needed exactly 240 px.

Later the same day the owner found the rows too tight and the last skill box too
loose, and asked for a looser card with a skill box of one fixed size. Since then:
the rows of the card body are 4 px apart (2 before); the skill box is always 62 px
high, room for four lines, which is the longest skill text (巨石搜索, 谷雨食品), and
sits at the foot of the card just above the 清算 / 定价基数 line; the on-acquire box
sits right above it; whatever height is left over is empty space between the
figures and the two boxes. The card is 255 px high, which is exactly what the
tallest card (巨石搜索) needs. To make that fit, the on-acquire effect 协同 was
shortened to two lines ("每个与它有关的已配套需要得 3 现金。"). At 255 the whole
table still fits a 1366 × 950 screen; at 262 it was 12 px over. Run
`node /home/claude/design-layout/measure/measure.mjs 172` to see the numbers.
After building the real card component, check that no card's content exceeds
the fixed height (add a test or a script that renders all 72).

## Company card, top to bottom

1. **Band** in the industry colour: the industry name, then the resources the
   company **provides** as filled tags (resource colour, white bold text, a
   1 px white ring), and the stage on the right.
2. **Name row**, one line, never wraps: the name (13 px bold), then the
   resources it **needs** as outlined tags, then the cash-flow circle on the
   right (red when negative).
   - a need that is not supplied: white fill, dashed border and text in the
     resource colour;
   - a need that is supplied: pale tint fill, solid border in the resource
     colour, dark text;
   - no words like 需 / 供 / 缺 / 自供, and no "你能配套" hint;
   - a company in the market or in a hand (not owned) shows all its needs as
     not supplied;
   - a card with three needs uses tighter tag padding so the row still fits
     (see `.n3` in the mock).
3. **Marker row**, only on a company somebody owns, one line: 已重组, 减值 ×n,
   效率 ×n, 债务 ×n, 稀释 ×n (including pill markers), 护城河 and any other
   real marker. No "今年锁定" and no "持有 n 年". If the markers do not fit, this
   row scrolls sideways; it never wraps.
4. **Price strip**: six cells ×3 … ×13 with the price at each; the current
   cell is dark.
5. One line: "风险 N" on the left (the word has a dotted underline and opens
   the risk explanation). On the right, "收购价 N" for a card that can be
   bought or "当前终值 N" for an owned company, bold with a dotted underline;
   tapping opens a popup that shows how the number is made up (see "Popups").
   The terminal multiple is **not** printed on the card.
6. **Growth cells**, one line, never wraps (up to seven cells), and at the right end
   of the same line, small, "再投资 N": what the next cell costs.
7. **On-acquire box**, drawn exactly like the skill box: the chip 收购时, the effect's
   name in bold, then the effect's full text. It is as high as its words need
   (one to two lines) and sits right above the skill box.
8. **Skill box**: the kind chip (持有时 / 经营时 / 离场时), the skill name in
   bold, then the full skill text. It is always 62 px high (four lines) and
   sits at the foot of the card. The four chips
   have their own colours so they can be told apart at a glance: 收购时 purple
   `#6d3fc0`, 持有时 the ink colour, 经营时 teal `#0f766e`, 离场时 red `#b42318`.
   A skill that has been used and cannot be used again for now (an active skill used
   this year, or a once-a-game skill that is spent) is drawn grey with darker grey diagonal
   stripes over the whole box, built like the light red one of a skill not in effect
   (`.card-skill.spent`), its text dimmed; its popup says which of the two it
   is. There is no "技能今年已用" or "整局一次已用" tag any more (owner, 2026-12-29).
   A card in the viewer's hand shows the skill as it would stand right after
   buying it (no order placed yet), so a skill that would not work is already
   drawn as not in effect. When the
   skill is not in effect (a need is missing), the box turns light red with
   darker diagonal stripes (`repeating-linear-gradient(135deg, #fdeaec 0 7px,
   #f3bcc4 7px 9px)`); there is no "技能未生效" tag.
9. **Footer**, small grey: "清算 N" left, "定价基数 N" right.

No picture on company cards.

## Driver card

Band "驱动牌" with the cost on the right; name and cost circle; then the
card's **illustration**, 46 px tall and full width of the card, directly under
the name row; then when it is played, its text, and its English name. Convert
`drivers_art.js` into a typed client module (SVG strings or components keyed
by the driver's type id, not by its Chinese name). Each illustration is a
170 × 46 viewBox meant to be shown with `preserveAspectRatio="xMidYMid
slice"`. Do not redraw them.

## Resource colours

One colour per resource, used for its tags everywhere:

| resource | colour | tint |
|---|---|---|
| 原料 | `#7c4a1e` | `#f1e4d8` |
| 能源 | `#c62828` | `#fbe3e3` |
| 零部件 | `#2e7d32` | `#e0f1e1` |
| 设备 | `#475569` | `#e5e9ef` |
| 算力 | `#6d28d9` | `#ece3fb` |
| 数据 | `#1d4ed8` | `#e0e8fc` |
| 资金 | `#9a6700` | `#f7ecd0` |
| 保障 | `#0f766e` | `#dbf1ee` |
| 研发 | `#be185d` | `#fbe1ec` |

## Popups

The client already has a help system (`src/client/help`). Use it.

Moved into popups (opened by a "?" mark or by tapping a dotted-underlined
word), and no longer printed on the table:

- industry multiples: the legend and the rules for moving up and down; each
  industry's trait (tap the industry name);
- macro card: how risk appetite and interest rates work;
- milestones: one claimant each, 25 points each, the third triggers the end;
- public market: the research, bidding and year-end discard rules;
- companies and hand: holding limit, hand limit, what each marker means;
- card face: the text of each "收购时" effect (eight kinds);
- card tags: the colour and outline legend for resources, and what a striped
  skill box means;
- action bar: one use of each action per year; outsourcing does not use an
  action and its yearly fee;
- score track: how the score is computed;
- risk: terminal value = cash flow × (10 − risk); risk also sets interest.

Two new popups show a breakdown with real numbers:

- **收购价 N**: pricing base × the industry's current multiple, then each
  discount or surcharge that applies to this buyer as its own line, and the
  floor at half the list price. Use the engine's price function and expose
  the parts through `GameView` if they are not there yet.
- **当前终值 N**: current cash flow × (10 − risk), with the cash flow broken
  into card value, growth, efficiency markers, impairment, supply links and
  any skill bonus, and any override (relative valuation, unrestructured
  decline, dilution markers). Same approach.

## Help popups

A popup explains the thing that was tapped. The general rules of its topic are
there on request.

**Two kinds of call.** `Help` with an `about` is specific: one named thing (a
skill, a driver card, a 收购时 effect, a macro card, a milestone, a philosophy
side or tile, an industry or its trait, a stage, a marker, a resource tag, a
settlement step in the log) or one figure (cash flow, 收购价, 当前终值, 风险,
清算, 定价基数, growth cells, re-investment, a driver card's cost, an industry's
multiple, a player's score). `Help` without one is general: every "?", the
counts beside a section title, the year, a rule's own name in running text,
and whatever is opened from 全部规则 or 相关.

**A specific popup**, top to bottom:

1. a small grey line with the kind of thing and whose it is;
2. its own name, and its English name when it has one (a figure without a name
   of its own keeps the topic's title);
3. the explanation, as normal text;
4. how it stands on the table now, sums included, in the yellow box;
5. "通用规则：<topic>", closed until it is tapped (`Disclosure`, a button with
   `aria-expanded`), holding the topic's body;
6. 相关 and 全部规则.

A general popup shows the topic's body at once, as before.

**Where the texts are.** `docs/v3-skill-notes.json` has the skills, by
`SkillId`: `term` (the valuation term), `card` (what it does on this card) and
`example` (worked with the printed numbers), shown as 这个术语, 在这张牌上 and
举个例子. It holds the same text as the rules document. The client imports it as
it is, and does not compile when a skill is missing. Nobody rewords it in the
client. `tests/v3/skill-notes.test.ts` checks the examples against the engine.
`text/things.ts` has the sentences for
figures, markers and stages; `src/client/v3/cards/companyAbout.ts` puts together
what a popup on a company card says.

## What must not change

- Every action, decision and edge case the current client supports.
- The motion (card flights, number changes) may be simplified where the old
  anchors no longer exist, but must not throw errors.
- Chinese text style: plain wording, the same terms as the rulebook.

## Checks before you report back

- `tsc -p tsconfig.tests.local.json` shows only the known noise.
- `tsx run-tests.local.ts` passes (213 tests today; add tests for any new pure
  function, such as the price and terminal-value breakdowns).
- `tsx scripts/build-client.ts` builds.
- Whole games in a browser with Playwright, using the existing scripts
  (`ui-v3-play.local.mjs <width> <bots> [tag]`): at 1366 × 950 with 3 bots, at
  1280 × 830 with 3 bots, and at 390 wide with 2 bots. Ten years each, no
  toasts, no console errors, the score sheet matching the track. At 1366 × 950
  assert that the page is not taller than the window while no row has more
  than six cards and no panel is open. At every size no card row may scroll
  sideways. With seven cards in the hand the row wraps, the page scrolls and
  the side column stays in view.
- Screenshots into `shots.local/` named `layout2-…`: the viewer's turn at
  1366 × 950; viewing another player; another player's turn; an action form
  open; a pending decision; each popup kind; 2200 wide; 1280 × 830; 390 wide.
  Look at them yourself and fix what is wrong before reporting.

Do not commit, push or deploy. Report what you built, what you could not do,
and anything in this specification that turned out to be wrong or impossible.

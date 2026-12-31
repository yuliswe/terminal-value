# Phone layout and choosing cards on the table (approved changes)

Two changes on top of `docs/v3-layout.md`. Client only; no rule changes.

## A. Phone layout

The owner's instruction: the phone layout changes exactly one thing compared
with the wide layout. The side column becomes a modal opened by a floating
button, closed by swiping down. Nothing else moves and no size changes. The
phone browser's pinch zoom must be free to scale the whole page; the player
will zoom and pan on their own.

So the stacked phone layout built in the first pass is replaced:

- **When it applies**: when the device's screen is too narrow for the two
  columns (the same 1100 px threshold, judged by the device's own width, not
  by a layout viewport this change is about to alter). A narrow desktop window
  gets the same mode.
- **The table**: the main column exactly as on wide screens: market row,
  companies row, action slot, hand row, each card 172 × 240, the column at its
  natural width (1065 px). No stacking, no smaller cards, no bottom-pinned
  action bar.
- **One scale for everything.** The owner corrected the first build: the
  table's scale must not be altered, and the modal must have the same scale as
  the table. So in this mode nothing is counter-scaled and nothing is shrunk
  to fit. The page is drawn at its natural size and the browser's pinch zoom
  scales the whole page, modal, popups and button included, by the same
  factor. Remove the `visualViewport` counter-scaling layer.
- **Viewport**: `width=device-width, initial-scale=1`. Do not set the viewport
  width to the table's width. On first load the table is at natural size and
  is larger than the phone's screen; the player zooms out or pans, and the
  owner accepts that. Nothing may block pinching in or out: no
  `user-scalable=no`, no `maximum-scale` that stops zooming in, and a
  `minimum-scale` low enough (0.2) that the whole table width can be brought
  on screen.
- **Scrolling**: the page scrolls and pans normally in this mode. Keep
  `overscroll-behavior: none` so pull-to-refresh stays off.
- **Floating button**: one round button that opens the side column, at page
  scale (it grows and shrinks with the zoom like everything else). It is
  anchored to the bottom-right corner of the area the player currently sees,
  so it is always reachable; use `visualViewport` for its **position only**.
  It shows whose turn it is at a glance (yellow when it is the viewer's turn).
- **The modal**: the side column itself, at its normal 288 px width and at
  page scale, shown as a sheet that rises from the bottom of the area the
  player currently sees (position from `visualViewport`, no scaling), centred
  horizontally, no taller than the visible area, scrolling inside itself. It
  contains everything the side column contains, in the same order: multiples,
  year and macro card, milestones, score track, players, log. Tapping a
  player there switches the view and closes the sheet.
- **Closing**: swipe down on the sheet (drag from its handle or header, or
  from the content when it is scrolled to the top), tap the backdrop, or a
  close button. The sheet follows the finger and either closes or springs
  back.
- Popups (help, breakdowns, full log) follow the same rule: page scale,
  placed inside the area the player currently sees.

The wide layout (≥ 1100 px) does not change.

## B. Choosing cards on the table

This applies to every screen: the wide layout and the phone layout alike.

Today each action opens a form with one button per possible play. The owner
wants this instead, for every action that involves choosing cards:

1. Tapping an action button enters **selection mode** for that action. It can
   be cancelled.
2. In selection mode, cards that cannot be chosen are greyed out.
3. Cards that can be chosen show a **slow pulsing glow** so the player sees
   what is available.
4. Tapping one selects it. A selected card gets an **overlay**: the card
   darkens slightly and a large check mark sits in the middle. Tapping it
   again deselects it.
5. A **confirm** button plays the selection.

### General model

Use the legal options the engine already provides (`legalOptions`). For the
action in progress, each option uses a set of cards (the fields of the action
that name a card: `cardId`, `target`, `customer`, `supplierCardId`, a market
index, and so on).

- The player's selection is a set of cards.
- A card is **selectable** when adding it to the selection still matches at
  least one option. Everything else on the table is greyed out and ignores
  taps. Selected cards stay tappable so they can be deselected.
- The selection is **complete** when its card set equals the card set of at
  least one option. Then the confirm button is enabled.
- When several options share the same card set (sell or liquidate the same
  company; issue debt, issue equity or repay on the same company; a skill
  that asks for an industry), show **one confirm button per option**, each
  labelled with what it does and what it costs or pays.
- Options that use no card at all (draw from the deck in 调研) are plain
  buttons in the bar while the mode is on.
- Inputs that are not cards (an offer amount for a hostile takeover) stay as
  an input in the bar, next to the confirm button, once the cards are chosen.
- Put this matching logic in a pure, tested module. Do not write per-action
  special cases where the general rule works.

### The bar in selection mode

The action slot turns into: the action's name and one line saying what to
pick ("收购：点手牌里要买的公司"), then the confirm button or buttons, then
"取消". The other action buttons are hidden while the mode is on. The confirm
button's label states the consequence in full ("付 35 收购清源水务，资源倍数
+1 格"), and the score change the client already previews before a move is
shown beside it. This replaces the "ask twice" second step for these actions;
keep the second step only where a move cannot be undone and the label alone
is not enough.

Forms that open over the table (`SlotPanel`) are no longer used for these
actions.

### Each action

Rule change: efficiency markers can no longer be bought. 经营 has three parts now,
driver cards, active skills and acceleration, and the table below is up to date.

| Action | What is selectable | Confirm |
|---|---|---|
| 调研 | A market card. "从牌库抽牌" is a button in the bar. | "调研：拿走 X" |
| 收购 | A company in hand that can be bought. Optionally also 「流动性折价」 in hand, which changes the price. | "付 N 收购 X" |
| 收购 with 恶意收购 | 「恶意收购」 in hand, then a target company on another player's table. The player switches view with the chips while the mode stays on; chips of players who have a valid target pulse too. Then the offer amount in the bar, with the quick amounts for 1, 2 or 3 pill markers. | "报价 N 收购 X" |
| 经营 | A driver card in hand, then its target company or companies when it needs them. Or one of the viewer's companies, for its active skill or acceleration (one confirm button each); a company with neither is not selectable. The mode stays on after each play, because 经营 allows several; "完成" leaves it. | per option |
| 融资 | One of the viewer's companies. | "发债 得 N" / "增发 得 N" / "回购 付 N" |
| 退出 | One of the viewer's companies. Optionally also 「控制权溢价」 in hand. | "出售 得 N" / "清算 得 N" |
| 外购 | One of the viewer's companies with an unmet need, then a supplier's card on another player's table. A company with an order can be chosen alone to cancel it. | "下单 每年付 N" / "取消订单" |

### Decisions

Decisions that choose cards lying on the table use the same mode, entered
automatically because the game is waiting for them: discarding down to the
hand limit (select the cards to discard), picking a market card, choosing a
lender, forced liquidation. "None" answers are buttons in the bar.

Decisions whose cards are not on the table (keeping cards just drawn, the
founder choice) keep their panel, but the cards in it use the same look: pulse
when selectable, overlay with a check mark when selected, one confirm button.

Fixing a philosophy tile works the same way: each side is a card, and the confirm
button reads "翻定 <side name>" (`docs/v3-tiles.md`, section 5).

Decisions that are not about cards (bids, answering a takeover, reinvestment) do
not change.

### Look

- **Greyed out**: reduced opacity and saturation; no pointer response.
- **Selectable**: a soft glow around the card that breathes slowly (a cycle of
  about two seconds), in the game's gold (`#f2b632`). With
  `prefers-reduced-motion` use a steady outline instead.
- **Selected**: an overlay over the whole card, a slight dark tint
  (about `rgba(20, 33, 61, 0.45)`), with a large white check mark in the
  centre (about 64 px). No pulse while selected.
- While the mode is on, taps inside a selectable card select it; the help
  links inside cards are inactive until the mode ends.
- Rows that scroll sideways must still scroll in this mode.

### Checks

The checks in `docs/v3-layout.md`, plus:

- unit tests for the selection matching module (selectable set, completeness,
  several options on one card set, options with no card);
- the whole-game browser scripts updated to play through the new mode, at
  1366 × 950 and in phone mode at 390 × 844, with every action kind and every
  card-choosing decision used at least once;
- in phone mode: the floating button stays in the corner of the visible area
  after a programmatic pinch zoom and pan (emulate with CDP
  `Emulation.setPageScaleFactor` or touch gestures), the sheet opens, is
  readable, and closes on a downward swipe;
- every card that can be chosen can be tapped, in both layouts, at every zoom and
  scroll position, and while it still slides to a new place after a card left its row
  (a hand of seven that closes up moves its last card from the second line to the end
  of the first). A script that taps a card must wait for that slide before it scrolls
  the card into sight;
- screenshots `select-…`: each action's mode with nothing selected, with a
  complete selection, a hostile offer in progress while viewing another
  player, the discard decision, and the phone sheet open and half-dragged.

Do not commit, push or deploy.

## C. Later corrections from the owner

### Phone mode has one scale

See section A, "One scale for everything". The first build counter-scaled the
button and the sheet and shrank the table to the screen width; both were
wrong.

### Fewer hints

Confirm buttons in selection mode name the move and the card and nothing
else ("出售驰远汽车", "清算驰远汽车"). No cash amounts, multiple moves or score
changes on buttons or beside them, no notes that compute an outcome for the
player, no quick amounts on a hostile offer. The breakdown popups on a card's
"收购价" and "当前终值" stay, because the player opens them on purpose.

The same holds for the decision panels. Players read the cards and do the
sums themselves:

- Answering a hostile takeover shows no terminal value, no cash after the
  sale and no loss from the pill. It names the offer, the number of pill
  markers a refusal costs and what a marker does. When the company carries
  debt, one plain sentence says that the debt is repaid out of the money.
- The re-investment panel shows the cash in hand, which cell comes next, the
  price on the button and the discounts. It does not show the interest and
  arrears due next, or what a cell adds to the cash flow.

One exception, kept at the owner's request: the panel for ending the turn
still shows "这个回合对你分数的影响：A → B" and what it is made of. It must leave
no change out:

- The milestone selected in the panel counts: its points are in the total and
  in the row "⑤ 里程碑", and both follow the selection. When it is the one
  that ends the game, the total is scored by the rules of the end.
- Below the score rows, one line for what the score does not show yet:
  "还没算进分数：每年现金流 +3 · 每年利息 +2". It compares the player's total
  cash flow (the figure in the player block) and the interest due with the
  start of the turn. An entry shows only when it changed.

### One confirmation per move

No move may ask the player to confirm twice.

- A move chosen in selection mode is confirmed by its confirm button. There
  is no second question after it. When the move cannot be taken back, the
  words "不能撤销", with a short reason before them when there is one, stand beside the button.
- A move made with a plain button that cannot be taken back (drawing from the
  deck, for example) asks once.
- Ending the turn asks once.

### Two ways to go back

The single 撤销 button becomes two buttons, always shown together in the
action slot:

- **撤回上一步** goes back one step so the player can choose again.
  - In selection mode with cards selected: deselect the card selected last.
  - In selection mode with nothing selected, or on a question: leave it and
    return to what was there before.
  - Otherwise: take back the last move that was sent, and nothing more. Then
    put the player back in that action's selection mode so they can choose
    again.
- **本回合重来** takes back everything since the start of the turn, or since
  the last move that could not be undone, exactly as 撤销 does today.

This needs the engine to remember each step, not only one checkpoint: keep a
stack of snapshots since the checkpoint, push one before each move that can
be undone, clear it whenever the checkpoint moves. `undo` pops one step;
a new `restart` action returns to the checkpoint. The view exposes whether
each is possible. Snapshots must not nest (strip the stack and checkpoint
from what is stored, as `snapshot` does now), must never reach another
player's view, and must survive saving and loading a room. Old saved rooms
without the stack must still load.


## What cannot be taken back (2026-12-29)

The server looks one move ahead. Every action in `GameView.options` carries `final` when the
state it leads to cannot be undone, with the reason (`whyFinal` in `src/v3/game.ts`):
`others` (another player has to answer: bids, following a report, a hostile offer, a sale
inquiry), `cards` (a card was drawn or turned up), `rule` (opening a report, 破产重组),
`turn` (the turn went on, also when the year's last turn ends and settlement waits for somebody), `answer` (it answers a decision that was final already, or it is a pick outside any turn: a founding company, an answer during settlement), `over` (only when the move really ends the game).
The client no longer guesses: `finalBecause(action)` turns the reason into words.

A move that only asks its own player to choose (授信 after a purchase, 捡漏 before a market
card is taken, the efficiency marker of 技术转让) is not final. 撤回上一步 works while the
choice is open and after it, and leads back to the choice, then to the move before it.

Where it shows: beside the confirm buttons, as a red box with a round "!" (`.pick-notes.final`).
One line when all the chosen moves are final for the same reason ("别人要回应，不能撤销。"); otherwise one line for each final move, naming it. A move made with a plain
button is still asked about once in a box of its own. Answers to a decision are never asked
about twice.


## Why a card cannot be chosen (2026-12-29)

A greyed card answers: pointing at it shows the reason as a tooltip, tapping it shows the
same sentence in a dark box at the top of the screen for six seconds (`.toast.why-not`;
gone when tapped or when the choice changes).

The server keeps the engine's message for every candidate move it refused
(`GameView.refused`, from `surveyMoves`). `whyNot(game, mode, chosen, cardId)` takes the
refusals of the mode's moves that use the card together with what is already chosen, and
says them through `src/v3/refusalText.ts`, the same table the server's error toasts use.
A philosophy ban names its side and the numbers (`acquireBan` in `src/v3/rules.ts`), for
example "北辰游戏现在不能选。你翻定了「逆向派」：科技倍数比基准高 3 格，高 2 格或更多就不能
收购。" Moves are named only when different moves are refused for different reasons. When
no move of the mode uses the card at all: "「收购」里用不到 X。"; when it does not go with
the cards already chosen: "X 和已经选的牌配不上。"

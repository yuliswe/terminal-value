# Third edition: server and browser client

This is the specification for wiring the finished third-edition engine (`src/v3`) into
the server and for the new browser client. The rulebook text is `docs/v3-rules.txt`
(Chinese; section 9, long/short, is NOT implemented and must not appear in the UI).

## What already exists (do not rewrite)

- `src/v3/game.ts`: `applyAction(state, playerIndex, action | {kind:'undo'})` (pure, throws on
  illegal moves), `awaitedPlayer(state)`, `finalScores(state)`, the `Action` union
  (`TurnAction` on your own turn, `DecisionAction` to answer `state.pending[0]`).
- `src/v3/setup.ts`: `createGame({players:[{id,name,isBot}], seed})`.
- `src/v3/view.ts`: `toView(state, viewer)` -> `GameView` (hands and decks hidden; `options`
  is the list of legal actions for the viewer; `scores` is everyone's live score sheet;
  `awaited`, `you`, `canUndo`).
- `src/v3/bot/choose.ts`: `chooseAction(state)` for whichever computer player is awaited.
- `src/v3/rules.ts`: pure queries that also work on a `GameView` (a `PlayerView` is a
  `Seat`, a `GameView` is a `Table`): `cashFlowOf`, `riskOf`, `stageOf`, `supplyOf`,
  `supplierOf`, `skillActive`, `purchasePrice`, `saleBase`, `salePrice`, `liquidationValue`,
  `terminalValue`, `debtRoom`, `debtProceeds`, `interestPerMarker`, `interestDue`,
  `equityProceeds`, `reinvestCost`, `driverCost`, `milestoneMet`,
  `holdingLimit`, `trackLength`, `missingNeeds`, `yearIncome`.
- `src/v3/acquire.ts` `hostileFloor`, `pillStep`, `pillMarkersFor`, `src/v3/operate.ts` `accelerateCost`,
  `src/v3/exit.ts` `isLocked`, `src/v3/settlement.ts` `mayReinvest`, `openTiles`, `handLimit`,
  `src/v3/growth.ts` `stepBlock`.
- Card data and Chinese names in `src/v3/data/*` and `src/v3/cards.ts`.
- `src/v3/state.ts`: `GameState`, `Decision` (twelve kinds), `Turn`, `Settlement`.
- Tests: `tests/v3/*` with `tests/v3/scenario.ts` helpers.

## Phase 1: server

1. `src/shared/protocol.ts`: `RoomView.game` is `GameView` from `#src/v3/view`;
   `ActionRequest.action` is `Action | { kind: 'undo' }` from `#src/v3/game`.
2. `src/server/rooms.ts`: use the v3 `createGame`, `applyAction`, `awaitedPlayer`,
   `chooseAction`, `toView`. Drop bot plans. A bot move can take about a second of CPU
   in a four-player game; that is acceptable.
3. `src/server/storage.ts`: a saved room whose game is not a third-edition state (no
   `pending` array) loads with `game: null`, i.e. back in the lobby. Never crash on it.
4. Errors thrown by the engine are English developer messages. Map the ones a player
   can run into to Chinese at the server boundary (a table of message prefixes is
   fine); unknown messages fall back to 「这一步现在不能做」.
5. Server tests: port the existing room tests to the new engine.

## Phase 2: browser client

The table's layout, what stands on a card and what is in a popup are specified in
`docs/v3-layout.md`, which replaces the arrangement described below wherever the two
differ. The rules of the road still hold.

New components under `src/client/v3/`; `RoomScreen` renders them. Keep the existing
shell (Home, Lobby, RoomScreen, api, useRoom, Help/HelpProvider, pane tabs, styles).
All text in Chinese. Works at 390 px wide and on ultra-wide screens.

Rules of the road:

- Offer only legal moves. Build every control by filtering `game.options`; never
  re-derive legality in the client. Two inputs are open-ended and validated by the
  server: a bid amount (minimum = the lowest bid in `options`, at most your cash) and a
  hostile offer (minimum = the lowest offer for that company in `options`, which has up to
  three: one for each number of pill markers).
- Show numbers by calling the rule queries on the view; do not re-implement rules.
- Anything that draws or turns up a card cannot be undone: ask for confirmation first
  (research from the market or the deck, 尽职调查, swapping a 恶意收购 card, buying a company with 尽调 or 捡漏,
  ending the turn). Everything else is undoable with 撤销 while `game.canUndo`.
- Every number, icon and marker on a card or board opens a help modal that explains it
  (reuse `Help`). Rewrite `src/client/help/topics.ts` for the third edition from
  `docs/v3-rules.txt`, including a rules index.
- Short functions and small components; no long functions mutating a shared object.

Screens and parts:

1. **Board**: year n/10 and whose turn; the macro card (name, English, 追捧/避险/正常,
   this-year text, lasting text), rate regime, lasting effects in force (投资抵免,
   金融监管); the multiple track: six industries by six cells ×3…×13 with the multiple
   marker and the baseline marker; the public market (company cards with the viewer's
   price now, and a badge when the card supplies one of the viewer's unmet needs or the
   viewer supplies its needs); deck counts; the milestone row (name, conditions, 25 分,
   a badge when the viewer meets it, and how many each player holds out of the number
   that ends the game); the log.
2. **Company card** (market, hand and holding variants): name, industry colour, printed
   and current stage, needs (each: 自己配套 / 外购 from whom / 缺) and provides (with the
   order marker on it, if any), current cash flow, risk and terminal multiple, the growth
   track (cells, gain per cell, upgrade lines, markers walked, next reinvestment cost),
   the price strip ×3…×13 with the current cell lit, liquidation value, acquire effect,
   skill (kind, name, text; shown as 未生效 while `skillActive` is false), and the markers:
   efficiency, impairment, debt, dilution and poison pill, patents, moat, restructured,
   locked this year, years held, once-a-game used, free reinvestment.
   A company with a pill marker shows how many and, in place of its price, that it cannot
   be sold and why.
3. **Driver card**: name, cost after discounts, text, and when it is played (恶意收购: with
   an acquisition). On your turn a 恶意收购 card in hand has a button to swap it for a new
   driver card.
4. **Players**: every player, viewer first: cash, owed, live score and rank, hand count,
   exits, milestones, philosophy sides (fixed ones for everyone; the view sends a player's open
   tiles to that player only, see `docs/v3-tiles.md`), the five action slots with the ones used this year,
   and their companies.
5. **Action panel** (your turn, nothing pending): the five actions, used ones disabled,
   each opening its choices:
   调研 (a market card, or draw three keep two); 收购 (a hand company at its price, with
   流动性折价 when legal; or, only while `options` has hostile offers, a 恶意收购 card on
   another player's company: the minimum, and for each step up how many pill markers a
   refusal then costs the owner and what they take off its terminal value); 经营 (driver cards with their targets, active skills with their parameters,
   acceleration, each with its cost; efficiency markers can no longer be bought); 融资 (debt or equity per
   company with proceeds and what it will cost, repayment); 退出 (sell at the shown price,
   with 控制权溢价 when legal, or liquidate; then the one purchase from hand when
   `turn.freeAcquire`); 空过. Always available: place and cancel outsourcing orders, 撤销,
   and 结束回合 with the milestone to take, if any (warn when it would end the game).
   Before the turn is ended show how the viewer's score has changed since it began.
6. **Decision panel**, one form per `Decision` kind, and a waiting line when someone
   else is deciding: founder (two cards with prices), bid (the card, the highest bid so
   far, amount input, 不出价), answerBid (跟价 pays the bank / 放手 takes the money),
   keep, pickMarket (or skip), lender (company or skip), takeover (接受 with the cash
   after debt repayment / 毒丸 with the number of markers and what they will cost at the
   end; no cash moves),
   spinout, reinvest (per company: price, toggles for 复利派 and 技术外溢 when legal, then
   结束再投资), default (company and what it fetches), tile (both sides' gain and cost),
   discard.
7. **Score track** always in sight (port `ScoreTrack` to `game.scores`) and, when the game
   is finished, each player's score sheet in the order of a DCF valuation.
8. Card movement animations: port `motion/flights.ts` if it fits; otherwise leave it out
   and say so.

## Phase 3: remove the first edition

Once the new client works: move `src/game/rng.ts` to `src/v3/rng.ts`, delete `src/game`,
the old client components, old tests and `scripts/simulate.ts`, and update the README.
Nothing may import from `#src/game` afterwards.

## Checks before it counts as done

- `tsc -p tsconfig.tests.local.json` reports nothing new (the `it.each` TS7006 lines come
  from the local jest stub and are known).
- `tsx run-tests.local.ts` passes (this workspace has no network: jest and eslint are not
  installed, and nothing can be installed).
- `tsx scripts/build-client.ts` builds.
- A Playwright script (Chromium is at `/opt/npm-tools/node_modules/playwright/index.mjs`;
  see the old `ui-*.local.mjs` files for how they start pages against the local server)
  that creates a room with computer players and plays a whole game through the UI as a
  human: the founder choice, each of the five actions at least once, an answer to a bid
  or takeover when one comes up, reinvestment, a tile flip, a discard if needed, to the
  final score sheet, with no page errors and no console errors, at 1440 px and at 390 px.
  Save screenshots of the main states under `shots.local/`.

# Fourth edition, phase 1: engine, computer players, simulation

The rules to implement are in `docs/v4-changes.md` (Chinese; it lists only what differs from the
third edition, whose full text is `docs/v3-rules.txt`). This brief says how to build them. Phase 1
has **no new user interface**: the engine, the computer players, the tests and a simulation
script. The client only has to keep compiling.

Read first: `docs/v4-changes.md` in full, then `src/v3/game.ts`, `state.ts`, `types.ts`,
`options.ts`, `research.ts`, `acquire.ts`, `sale.ts`, `settlement.ts`, `milestones.ts`,
`rules.ts` (scoring, prices), `bot/*.ts`, `scripts/v3/design.mjs` and `scripts/v3/gen-data.mjs`.

## Ground rules

- Do not commit, push or deploy. Work in the working tree as it is; it already holds uncommitted
  changes from an earlier task, leave them in place.
- Data is generated: edit `scripts/v3/design.mjs`, run `node scripts/v3/gen-data.mjs`; a new
  parameter key must be added to the params list in gen-data.
- No network installs. Tests: `tsx run-tests.local.ts` (a local jest stand-in without
  `toBeLessThan`/`toBeGreaterThan`). Types: `tsc -p tsconfig.tests.local.json` (15 known TS7006
  lines are fine, nothing else). Client build: `tsx scripts/build-client.ts`.
- Every number in the rules is a parameter in `design.mjs`, never a literal in the engine.
- **You write no copy.** Every sentence a player reads (card names and texts, milestone texts,
  log lines, refusals) is in `docs/v4-texts.md`; copy it character for character. When you need
  a sentence that is not there, put a key with an empty string in the code, do not write the
  sentence yourself, and list the key in your report. This is the owner's explicit instruction.
- Code style of the repo: small functions, no long function that mutates a shared context,
  comments say why.
- An engine refusal a player can meet needs its Chinese wording in `src/v3/refusalText.ts`,
  taken from section 5 of `docs/v4-texts.md`.
- Every option the server offers already carries `final` (see `whyFinal` in `game.ts`); new moves
  that ask other players or reveal cards must come out final by the same function, not by a list.

## What to build

1. **Scoring and the end** (section 1). `scoreOf` without cash and without milestone points; cash
   only breaks ties in the final ranking. No "at cost" rule. Remove the end trigger and the last
   action after it (`trigger`, `finalQueue`): a game ends after the settlement of year 10, or after
   any settlement at which somebody's score has reached `P.END_SCORE[playerCount]`. Reports are
   revealed at the start of every settlement, as today.
2. **No deposit interest** (section 2), with the four replacements. `income.ts` and the client's
   income line lose the deposit part.
3. **Buy-back** (section 3): a move of the finance action, `buyback { cardId }`. Price: sale base times
   the multiple one cell below the industry's, plus 12 for a startup or growth company. 四方包装's skill becomes the hold skill
   described there.
4. **Milestones as unlocks** (section 4). Three fixed slots, one condition card per reward pile,
   drawn at setup. A player's unlocked rewards live on the player. Checked at the end of the
   player's own turn. No points, no trigger, no yearly change of cards. The three rewards:
   direct purchase from the company section at a premium, an immediate purchase after an exit,
   and more than two driver cards in one operate action with a surcharge from the third.
5. **Flagships** (section 5): six new company cards with `flagship: true`, their own pile, a
   market section of three. Their links change the current cash flow or the risk of the owner's
   other companies wherever those are computed (`cashFlowParts`, the risk function), so that
   terminal value, sale price and debt capacity follow. Bought only by direct purchase in the
   acquire action.
6. **The market in three sections** (section 6): companies as today, three driver cards, three
   flagships. Research may take a driver card from the market, with the same bidding as for a
   company. The year-end discard no longer moves a multiple. Driver section: the leftmost card
   is discarded at year end.
7. **Raising on a direct purchase** (section 6.4): a pair of decisions modelled on `bid` /
   `answerBid`, for both the premium purchase and a flagship. The buyer who lets go keeps the
   action and the disc; with nobody raising the declared purchase must go through.
8. **Computer players.** They must play the new game sensibly: value cash as what it can still
   become (worth about its face value early, less every year after the middle of the game,
   nothing after their last action), repay and buy back near the end, buy flagships when the
   links pay, take driver cards from the market, raise on direct purchases they want, use the
   three rewards. They pick the best legal option by looking one move ahead today
   (`bot/choose.ts`, `bot/value.ts`); keep that shape.
9. **Saved games.** `src/v3/upgrade.ts` must load a game saved by the third edition without
   crashing: fill the new fields with sensible defaults. Exactness is not required.
10. **Client.** Adapt only what is needed to compile and not crash: the score sheet without cash,
    no deposit line, no milestone points. New moves need no interface yet.

## Tests

Keep the suite green. Tests of rules that no longer exist are removed or rewritten for the new
rule, not skipped. Add tests for each new rule, in the style of `tests/v3/*.test.ts` with the
helpers in `tests/v3/scenario.ts`: scoring without cash and the tie-break; both ways a game ends;
buy-back prices at each multiple and its limits; each milestone condition; each reward, with its
surcharge; the flagship links (cash flow, risk, terminal value, gone when it leaves); the three
market sections through a year end; research taking a driver card with and without a bid; raising
on a direct purchase (nobody, match, let go, who may raise); whole random games
(`tests/v3/playRandomly.ts`) still finish and keep the invariants in `tests/v3/invariants.ts`.

## Simulation script

`scripts/v4/sim.ts`, run as `tsx scripts/v4/sim.ts <players> <games> [seed]`, computer players
only, fixed seeds. It prints, per run:

- average and winner's score; end-of-game cash; how many games the score line ended and in which
  year; the leader's score at each year end;
- companies held and purchases per player per year; exits; sales to players;
- flagships: how many bought, in which year, at what price, with how many companies linked at the
  time of purchase and at the end; how often a purchase was raised;
- milestones: for each condition card, the share of players who met it and the average year; how
  often each reward was used;
- finance: debt issued and repaid, equity issued, buy-backs and their average price;
- research: how often a card was taken from each section, how often bid on, average bid; reports
  opened;
- multiples: share of industry-years above, at and below the baseline, average distance;
- the share of the winner's score that came from each company stage, and whether the winner held
  a flagship.

Parameters can be overridden from the environment for tuning runs, for example
`END_SCORE=600 FLAG_BASE=18 tsx scripts/v4/sim.ts 4 40`, without editing files.

## When you report back

Say what you built and what you did not, every place where the rules were unclear and how you
decided, the test count, and the simulation output for 2, 3 and 4 players (40 games each). Report
problems you see in the numbers plainly; do not tune parameters yourself beyond making the
computer players functional.

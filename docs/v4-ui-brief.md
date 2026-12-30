# Fourth edition, phase 2: the interface

Phase 1 (engine, computer players, simulation) is done and in the working tree. Phase 2 makes
the new rules playable in the browser. Rules: `docs/v4-changes.md`. Layout rules of the existing
table: `docs/v3-layout.md`, `docs/v3-select.md`, `docs/v3-tiles.md`. **All wording:**
`docs/v4-ui-texts.md` and `docs/v4-texts.md`.

## Ground rules

- **You write no copy.** Every sentence a player reads is in the two text files; copy it
  character for character, with the numbers taken from the parameters as the existing help texts
  do. When you need a sentence that is not there, leave an empty string under a clearly named
  key and list it in your report. This is the owner's explicit instruction.
- Do not commit, push or deploy. Leave the uncommitted work in place and build on it.
- No network installs. Tests `tsx run-tests.local.ts`; types `tsc -p tsconfig.tests.local.json`
  (15 known TS7006 lines only); build `tsx scripts/build-client.ts`; a local server is
  `PORT=<port> BOT_DELAY_MS=20 DATA_DIR=<tmp dir> tsx src/index.ts` and must be stopped by its own
  process id when you are done. Playwright: `/opt/npm-tools/node_modules/playwright/index.mjs`.
- Follow what is there: cards are always 172 by 255, cards are chosen on the table through
  `src/client/v3/select/` (a move is a set of cards, `cardSets` in `plays.ts`), decisions that are
  not about cards have a panel in `src/client/v3/decisions/`, a greyed card says why
  (`select/whyNot.ts`), a move that cannot be taken back is announced from the `final` flag the
  server puts on each option. No text input anywhere; amounts use `AmountStepper`.
- Small functions, no long function mutating a shared context, comments say why.

## What to build

1. **The market in three sections.** The market panel keeps its first row of company cards. Under
   it a second row: the three driver cards, then the three flagships, each group under its small
   heading. On a narrow screen the rows wrap as card rows already do. Empty slots keep their
   place.
2. **Choosing cards for the new moves.** Research may pick a driver card of the market; the
   acquire action may pick a flagship, and a market company once 溢价收购 is unlocked (with
   流动性折价 as the existing purchase does); the immediate purchase after an exit follows the
   rewards the player has; finance may pick a company for a buy-back (two buttons when both sides
   of the marker are there); operate may play more than two driver cards once 组合经营 is
   unlocked, the surcharge shown on the button.
3. **Raising.** Panels for the decisions `raise` and `answerRaise`, modelled on `Bidding.tsx`,
   showing the card in question. Today a person who meets one of these decisions is stuck.
4. **Flagship cards.** A company card whose stage reads 龙头, with a link box where the skill box
   is (same place and height) and no on-acquire box. Companies that receive a link show it among
   their markers, in the cash-flow and risk popups, and of course in their numbers.
5. **Milestones.** The side column shows the three milestone cards as described in the text file,
   with a dot for every player who has met each; the player blocks show the unlocked rewards.
6. **Score.** No cash in the score anywhere; the score sheet shows cash as the tie-break line; the
   score track carries a tick for the score line; the turn's score preview leaves cash out of the
   total.
7. **Rules popups.** Replace, extend and add the topics as written in section 7 of
   `docs/v4-ui-texts.md`, and the sentences of section 8. Link the new topics from the things
   they explain (a flagship's link box, a milestone card, the section headings, the buy-back
   button, the raise panel, the score-line tick). Remove any sentence that still describes a
   removed rule; if removing leaves a topic without a needed sentence, list it.
8. **Waiting line, prompts, button labels** as in sections 3 and 4 of the text file.

## Checks you must run and report

- Unit tests, types, build.
- Every card fits: extend `ui-v3-cards.local.mjs` (or an equivalent script) to the flagships and
  report the tallest; nothing may spill at 172 by 255.
- Whole games in a browser with a scripted person against computer players, to year 10 or the
  score line, at 1366 by 950 and at 390 by 844, with no page errors, no console errors and no
  error toasts. `ui-v3-play.local.mjs` does this for the third edition; bring it up to date so the
  scripted person also researches driver cards, buys a flagship when it can, raises and answers
  raises, buys back and uses the rewards at least once across the runs. Report how often each
  new move was actually made.
- Prepared rooms (`new-rooms.local.ts` shows how) for: a raise the person may make; a purchase
  of the person's that was raised; a flagship with two linked companies; all three milestones
  met; a company with markers on both sides for a buy-back. Take a screenshot of each at both
  sizes into `shots.local/v4/` and say what each shows.
- The existing layout checks (`ui-v3-layout.local.mjs wide|phone`, `ui-v3-help.local.mjs`) still
  pass, updated where a rule they checked has changed. Say which checks you changed and why.

## Report

What you built, what you did not, every empty text key, every decision you had to make where the
documents were silent, the results of the checks above with numbers, and the paths of the
screenshots.

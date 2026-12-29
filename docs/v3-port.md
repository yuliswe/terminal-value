# Porting the game to the third edition of the rules

The rulebook is the tab「第三版规则」of the rules doc. The balance simulation that the
numbers come from lives outside this repo; `scripts/v3/design.mjs` is a copy of its card
data and `scripts/v3/gen-data.mjs` turns it into `src/v3/data/*.ts`.

The engine in `src/v3`, the server and the browser client all play the third edition; the
first edition has been removed.

## Not included yet, on purpose

- Long and short markers and the research reports (rulebook section 9). The mechanism is
  being redesigned. The driver deck here has 34 cards, without the 12 reports.
- Showing next year's macro card early. Discussed, postponed.

## Done

- `src/v3/data`: 72 companies, 34 driver cards of 14 kinds, 30 macro cards, 8 philosophy
  tiles, 14 milestones, parameters.
- The engine: `rules.ts` (queries), `setup.ts`, `turn.ts`, `research.ts` (bidding),
  `acquire.ts` (hand purchases, the eight acquire effects, the 恶意收购 card with its
  poison pill, and the swap of that card for another), `operate.ts` (driver cards, the eleven active skills, efficiency, acceleration),
  `finance.ts`, `exit.ts`, `orders.ts`, `growth.ts` (upgrade effects), `settlement.ts`
  (the ten steps), `milestones.ts` (row, rotation, end trigger), `game.ts` (dispatch,
  undo back to the last irreversible point), `view.ts` (what each player sees),
  `options.ts` (legal actions).
- Computer players: `bot/value.ts`, `bot/choose.ts`; `scripts/v3/botgame.ts` plays whole
  games between them and prints how often 恶意收购 is offered, accepted, pilled and
  swapped. They keep the card for an industry below its baseline, and offer only what
  they expect the owner to accept, so a pill in a game between computers is rare.
- Server and browser client: see `docs/v3-ui.md`.
- Tests in `tests/v3`: every action, acquire effect, active skill, driver card, upgrade
  effect, settlement step, milestone and endgame rule, plus random-play and bot games
  checked against invariants.

## To do

1. Long and short, once the mechanism is settled.
2. Re-tune the computer players against the balance simulation's results.

## Conventions

- Industries are `T H C I F R`, stages `S G M D`, as in the simulation.
- A multiple moves in cells of `P.MSTEP`; the track runs from `P.MMIN` to `P.MMAX`.
- Card text is the specification. Where the simulation's computer players take a
  shortcut (for example 分析师覆盖 only ever raising their own best industry), the
  engine follows the card.
- A hostile takeover needs a 恶意收购 card (`raid`); `docs/v3-raid.md` has the rule.
  `Holding.pillMarkers` counts the pill side of the dilution markers (0 to `P.PILL_MAX`),
  `Holding.diluted` is the one equity marker. The number of markers a refusal costs is
  fixed by `pillMarkersFor` when the offer is made and travels in the decision. A room
  saved before that count existed goes back to the lobby.
- The gains array of a card has one more entry than its track has cells; the extra one
  is only reached by 潜在市场.

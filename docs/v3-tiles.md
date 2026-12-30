# Philosophy tiles on the table (approved design)

Approved by the owner on 2026-12-29. Picture of the approved design: `notes.local/tiles-preview.png`
(source `notes.local/tiles-preview.html`). Layout, colours and sizes below are fixed; do not restyle.

## 1. The philosophy card

One card per side of a tile (16 sides). Same size as every other card: 172 × 240, class `card`, plus
its own class `tile-card`. It must look unlike company and driver cards, which are white.

A tile has two faces with two looks. The **front** is the first side in the tile's `sides` (L, G, N, FOC,
LONG, CON, ACT, DVD) and the **back** is the second (E, V, K, DIV, SHORT, MOM, PAS, CMP). The layout is
the same on both; only the colours differ:

| | front (class `front`) | back (class `back`) |
| --- | --- | --- |
| background | `#231638` | `#f3e7cc` |
| border | `1px solid #c9a24a` | `1px solid #7a5a24` |
| inner hairline (pseudo-element, `inset: 3px`, radius 4px, `pointer-events: none`) | `1px solid rgba(201,162,74,.55)` | `1px solid #a9843f` |
| text | `#f1e9d8` | `#3a2a12` |
| kind line | `#e3c172` | `#7a5a24` |
| side name | `#fff` | `#3a2a12` |
| English name and foot | `#b9a9cf` | `#7a6a4c` |
| illustration border | `1px solid #c9a24a` | `1px solid #7a5a24` |
| `加成` label | `#7fe0aa` | `#1b6b3f` |
| `放弃` label | `#ff9d92` | `#a3262b` |
| dashed rule | `rgba(201,162,74,.45)` | `#c7ae78` |
| fixed state | `outline: 2px solid #f2c230; box-shadow: 0 0 0 4px rgba(242,194,48,.28)` | `outline: 2px solid #c98a00; box-shadow: 0 0 0 4px rgba(201,138,0,.3)` |

(In `notes.local/tiles-preview.html` these are `.card.sA` = front and `.card.sB` = back.)

- No coloured band. From top to bottom, with body padding `3px 8px 6px`:
  1. Kind line, centred, 10px bold, letter-spacing 1px, top padding 5px:
     `投资理念 · <tile name>` (e.g. `投资理念 · 经营之道`).
  2. Name line, centred: side name 14px bold, then the English name 10px.
  3. Illustration, 44px high, full width of the body, radius 3px, cover.
  4. `加成` label (10px bold) and the side's `gain` text.
  5. A dashed rule, then `放弃` label (10px bold) and the `cost` text.
  6. Foot, centred at the bottom, 10px: `另一面：<other side's name>`.
- Texts come from `src/v3/data/tiles.ts` (`name`, `english`, `gain`, `cost`); never retype them.
- No card may overflow: the longest sides (杠杆派, 逆向派, 市场定价派) fit in the picture; add them to the
  card-fit check (`ui-v3-cards.local.mjs`).

States:

- **fixed**: the outline and glow of its face (table above), and a gold pill `✓ 已翻定` (background `#f2b632`,
  text `#14213d`) at the right edge over the lower part of the illustration.
- There is no "given up" look: once a tile is fixed, its other side is not shown anywhere (owner's decision,
  2026-12-29).
- **open**: nothing extra.

Tapping a card's name opens the existing help popup for that side (same content as today's chip).

## 2. Illustrations

`docs/design/tiles_art.js` holds the sixteen drawings (keys `L E G V N K FOC DIV LONG SHORT CON MOM ACT PAS DVD CMP`,
which are the SideIds), each an SVG body on a 170 × 46 field, written with the helpers of the driver drawings.
Turn them into `src/client/v3/cards/tileArt.ts` the same way `driverArt.ts` was made from `drivers_art.js`
(finished SVG strings, shared pieces named once). Do not redraw or simplify them.
Each drawing has its own `<defs>` ids (`bg`, `sp`, …), so show it as an image (`data:image/svg+xml` in an
`<img>` or a CSS background), never inline in the page, or the gradients of one card leak into another.

## 3. The player block

- Every player's block shows one chip for each side that player has fixed, and nothing else about tiles.
  Chip: height 18px, padding `0 8px`, radius 9px, 11px bold, in the colours of the side's face:
  front `#231638` background, `1px solid #c9a24a`, text `#f1e9d8`; back `#f3e7cc` background,
  `1px solid #7a5a24`, text `#3a2a12`. Tapping a chip opens the help popup for that side, as now.
- Remove the texts `还有 N 块没翻定` and `（还没翻定）` / `（都没翻定）`, and the viewer's `A / B` chips for open tiles.
  A player who has fixed nothing has no tile row at all.
- In the viewer's own block only, at the right end of the chip row: a button `投资理念 ›` (no count).
  Same pill shape, background `#fff`, border `1px dashed #231638`, text `#231638`.
  It opens the modal of section 4. It is shown for the whole game, whatever number of tiles is fixed.
- A spectator, and the viewer looking at another player, never sees that button or any unfixed tile.

## 4. The modal 「你的投资理念」

- Title `你的投资理念`. One line under it:
  `三块板块，每块两面选一面。第 1、3、5 年财年结算时各翻定一块；翻定之前两面都不生效。`
- One row for each of the viewer's three tiles, in the order the player holds them.
  - A tile **not yet fixed**: row head (tile name bold; under it `还没翻定`), the first side's card, the word `或`,
    the second side's card.
  - A tile **already fixed**: row head (tile name bold; under it `已翻定`) and ONLY the chosen side's card, in the
    fixed state, in the first card position. No second card, no `或`, and that card has no `另一面：…` foot line.
- On a wide screen the row head sits to the left of the cards. On the phone layout the row head goes above
  its two cards and the two cards stay side by side (2 × 172 + gap fits 390 wide at the table's scale; the
  modal uses the same scale as the table, as every other sheet does).
- The modal scrolls vertically if it is taller than the screen. It closes like the other popups.
- It only shows; nothing can be chosen in it.

## 5. Fixing a tile (the existing decision panel, `src/client/v3/decisions/Tile.tsx`)

Use the same cards. Each open tile is a row as in section 4 (row head, card, `或`, card). The player picks
in the table's selection manner: the cards that can be picked breathe gold, tapping one puts the tick
overlay on it, and one confirm button reads `翻定 <side name>`. No second confirmation and no computed
figures, as everywhere else. Tiles already fixed are not shown in this panel.

## 6. Checks

- Unit tests where there is logic (what another player and a spectator can see).
- Browser scripts: the modal at 1366 × 950 and 390 × 844 with 0, 1 and 3 tiles fixed; the fixing panel in
  years 1, 3, 5; another player's block with 0 and 3 fixed; no card overflows; no horizontal scroll.
- Whole games at both sizes still finish with the same scores as the baseline.

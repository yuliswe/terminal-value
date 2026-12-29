# Change: hostile takeover becomes a driver card

The rulebook text is `docs/v3-rules.txt` (section 8 「收购」, section 4 「稀释标记」, section 15
「收购和恶意收购」 and 「回购」, the driver table in section 17). This note lists what has to
change in the code. Rules and numbers are settled; do not change them.

## The rule

- 「恶意收购」 is a driver card: type `raid`, 3 copies, cost 0 (the driver deck is 32 cards).
- It is played with the acquire action, in place of buying from hand. Without the card in
  hand there is no hostile offer. The card is discarded when the offer is made, whatever
  the owner answers. It cannot be played in an operate action and does not count towards
  the two driver cards of one.
- Extra condition on the target: its industry multiple is below its baseline when the
  card is played. The old conditions stay: mature or declining, held by its owner through
  one settlement, no poison pill marker on it, the bidder has room and the cash, the
  bidder's philosophy bans apply, no discounts, no acquire effect.
- Minimum offer, unchanged: max(1, sale base) × the multiple two cells up (never above ×13).
- The owner accepts (unchanged) or uses the poison pill. With the pill no cash moves
  (the 10 cash fee is gone). The company gets pill markers:
  `1 + floor((offer - minimum) / (2 * max(1, sale base)))`, at most 3. The number is fixed
  when the offer is made and shown to both players.
- Every dilution marker, pill side or equity side, lowers the terminal multiple by 3. A
  company can carry one equity marker and up to three pill markers.
- An unrestructured declining company scores half its liquidation value with one
  dilution marker of either side on it, and 0 with two or more. (This replaces the
  sentence above about "however many".)
- While a company has any pill marker it cannot be taken over, cannot issue equity, and
  its owner cannot sell it, only liquidate it (forced liquidation in a default is
  unaffected). 回购 removes one marker per use (either side, the player's choice); once
  every pill marker is gone it can be sold and taken over again.
- The purchase an exit allows (a full portfolio's swap, 市场定价派, 壳资源) buys a company
  from hand only; the card cannot be played there.
- A player may, on their own turn, discard a 恶意收购 card from hand and draw one driver
  card. It takes no action and can be done any number of times. (顺势派 can never use the
  card, and hand cards cannot otherwise be discarded.) A draw cannot be undone.
- Accepting a takeover is not an exit for the seller: no exit marker, no exit skills, no
  控制权溢价.
- When the sale base is 0, both the minimum offer and the step use 1 in its place, so
  the step is 2.

## Code

1. `scripts/v3/design.mjs` and `scripts/v3/gen-data.mjs`: add the `raid` driver (name
   恶意收购, English "Hostile takeover", cost 0, 3 copies, the card text from the rulebook's
   driver table) and regenerate `src/v3/data`. Add `PILL_MAX: 3` to the parameters and
   drop `HOST_FEE`.
2. `src/v3/types.ts`: `Holding.pill: boolean` becomes `pillMarkers: number`. Everything that
   read `pill` follows (`dilutionMarkers`, `mayIssueEquity`, takeover immunity, buyback,
   `newHolding`, tests, client).
3. `src/v3/acquire.ts`: `hostileOffer` needs a `raid` card in hand and discards it; checks
   the baseline condition; no fee check. A new exported query gives the pill markers an
   offer would force. The `takeover` decision carries that number. `answerTakeover` adds
   the markers and moves no cash on a pill.
4. `src/v3/operate.ts`: buyback removes one pill marker at a time. `raid` is refused in an
   operate action like 控制权溢价. `src/v3/exit.ts`: no sale while a pill marker is on the
   company. `src/v3/rules.ts`: the declining-company scoring above. A new free turn
   action discards a `raid` card and draws one driver card.
5. `src/v3/options.ts`: hostile candidates only with the card in hand, at three offers:
   the minimum, one step up, two steps up.
6. Computer players: nothing structural; check that they hold the card, use it when a
   takeover is worth it and answer sensibly. `scripts/v3/botgame.ts` should show a
   plausible rate (the balance simulation expects roughly 0.2 to 0.9 offers a game with
   four players).
7. Client: the hostile part of the acquire form appears only when `game.options` has
   hostile offers; it shows the minimum and what each step up forces on the owner. The
   takeover decision shows the offer, the cash after debt repayment, and how many markers
   the pill would cost and what that takes off the company's terminal value. Company cards
   show the number of pill markers. The driver card shows that it is played with an
   acquisition. Help texts for 恶意收购, 毒丸 and 稀释标记 follow the rulebook.
8. Tests: update the takeover tests (card needed and discarded, baseline condition, marker
   count at the three offer levels and its cap, no cash on a pill, immunity until every
   pill marker is gone, buyback one at a time, scoring with several markers, driver deck
   of 32 in the invariants, no sale under a pill marker, the discard-and-draw action, a
   declining company with one and with two markers, the card refused on an exit's free
   purchase) and the browser scripts' takeover checks.
9. Client, in addition: a button on the 恶意收购 hand card to discard it for a new card
   (with the usual confirmation for a draw); a pilled company shows why it cannot be sold.

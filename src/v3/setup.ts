import { DRIVER_CARDS, REPORT_CARDS, companyOf } from '#src/v3/cards';
import { COMPANIES } from '#src/v3/data/companies';
import { MACROS } from '#src/v3/data/macros';
import { MILESTONES } from '#src/v3/data/milestones';
import { P } from '#src/v3/data/params';
import { TILES } from '#src/v3/data/tiles';
import { drawCompany } from '#src/v3/decks';
import { newHolding } from '#src/v3/holding';
import { flipMacro } from '#src/v3/macro';
import { dealMilestones } from '#src/v3/milestones';
import { decisionOf, newTurn } from '#src/v3/state';
import type { GameState } from '#src/v3/state';
import type { Player, Table } from '#src/v3/types';
import { shuffled } from '#src/v3/rng';

export type NewPlayer = { id: string; name: string; isBot: boolean };

/** What a founder company costs: the listed price, with no discount and no skill. */
export function founderPrice(
  table: Pick<Table, 'multiples'>,
  cardId: string
): number {
  const card = companyOf(cardId);
  return card.priceBase * table.multiples[card.industry];
}

function askFounder(state: GameState, playerIndex: number): void {
  const options = [drawCompany(state), drawCompany(state)].filter(
    (cardId): cardId is string => cardId !== null
  );
  state.pending = [{ kind: 'founder', playerIndex, options }];
}

/** Company cards that make up the deck; flagships lie in a pile of their own. */
const ORDINARY = COMPANIES.filter(card => !card.flagship).map(card => card.id);
export const FLAGSHIPS = COMPANIES.filter(card => card.flagship).map(card => card.id);

export function createGame(args: {
  players: NewPlayer[];
  seed: number;
}): GameState {
  const count = args.players.length;
  if (count < 2 || count > 4) throw new Error('The game takes 2 to 4 players');

  const companyShuffle = shuffled(ORDINARY, args.seed);
  const reports = shuffled(
    REPORT_CARDS.map(card => card.id),
    companyShuffle.seed
  );
  const boxedReports = reports.items.slice(P.REPORTS);
  const driverShuffle = shuffled(
    DRIVER_CARDS.map(card => card.id).filter(id => !boxedReports.includes(id)),
    reports.seed
  );
  const macroShuffle = shuffled(
    MACROS.map(spec => spec.id),
    driverShuffle.seed
  );
  const milestoneShuffle = shuffled(
    MILESTONES.map(spec => spec.id),
    macroShuffle.seed
  );
  let seed = milestoneShuffle.seed;

  const companyDeck = companyShuffle.items;
  const driverDeck = driverShuffle.items;
  const players: Player[] = args.players.map((player, seat) => {
    const tiles = shuffled(
      TILES.map(tile => tile.id),
      seed
    );
    seed = tiles.seed;
    return {
      ...player,
      cash: P.START_CASH + (count === 4 ? P.SEAT[seat] : 0),
      owed: 0,
      hand: driverDeck.splice(-P.HAND0),
      holdings: [],
      exits: 0,
      reorgs: 0,
      usedSlots: [],
      operatedThisYear: false,
      acquiredThisYear: false,
      issuedEquityThisYear: false,
      tiles: tiles.items.slice(0, 3),
      sides: [],
      milestones: [],
    };
  });

  const flagships = shuffled(FLAGSHIPS, seed);
  seed = flagships.seed;
  const flagshipDeck = flagships.items;

  const state: GameState = {
    rng: seed,
    players,
    companyDeck,
    companyDiscard: [],
    driverDeck,
    driverDiscard: [],
    market: companyDeck.splice(-(count + P.MKT_ADD)),
    driverMarket: driverDeck.splice(-P.MKT_DRV),
    flagshipMarket: flagshipDeck.splice(-P.MKT_FLAG),
    flagshipDeck,
    removedFlagships: [],
    reports: [],
    settledReports: [],
    boxedReports,
    multiples: { ...P.BASE },
    bases: { ...P.BASE },
    rate: 0,
    macroDeck: macroShuffle.items,
    macro: 'calm',
    taxCredit: false,
    regulation: false,
    year: 1,
    startIndex: 0,
    phase: 'founding',
    turnNumber: 0,
    turn: null,
    pending: [],
    settlement: null,
    milestoneRow: dealMilestones(milestoneShuffle.items),
    log: [],
    checkpoint: null,
    steps: [],
    canUndo: false,
    canRestart: false,
  };
  flipMacro(state);
  askFounder(state, state.startIndex);
  return state;
}

/**
 * The player waiting on a founder decision buys one of their two cards. It takes no
 * action, triggers no acquire effect and leaves the multiple alone.
 */
export function chooseFounder(state: GameState, cardId: string): void {
  const { playerIndex, options } = decisionOf(state, 'founder');
  if (!options.includes(cardId)) throw new Error('Not one of the two cards');
  const player = state.players[playerIndex];
  const cheapest = Math.min(...options.map(id => founderPrice(state, id)));
  const price = founderPrice(state, cardId);
  // You must buy a card you can afford; if you can afford neither, the cheaper one takes all your cash.
  if (price > player.cash && (cheapest <= player.cash || price > cheapest))
    throw new Error('Buy a founder company you can afford');
  const paid = Math.min(price, player.cash);
  player.cash -= paid;
  player.holdings.push(newHolding(cardId, paid));
  for (const other of options)
    if (other !== cardId) state.companyDiscard.push(other);
  state.log.push({
    year: state.year,
    playerIndex,
    text: `以 ${paid} 现金买下创始公司${companyOf(cardId).name}`,
    kind: 'action',
  });

  const count = state.players.length;
  const next = (playerIndex + 1) % count;
  if (next === state.startIndex) {
    state.pending = [];
    state.phase = 'playing';
    state.turn = newTurn(state.startIndex);
  } else askFounder(state, next);
}

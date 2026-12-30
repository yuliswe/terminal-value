import { hostileFloor, pillStep } from '#src/v3/acquire';
import { cardOf, companyOf, driverIn, isCompany } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { TILES } from '#src/v3/data/tiles';
import { directPrice, lowestRaise } from '#src/v3/direct';
import { sectionOf } from '#src/v3/effects';
import { applyAction, awaitedPlayer, whyFinal } from '#src/v3/game';
import type { Action, DecisionAction, Offered, TurnAction } from '#src/v3/game';
import { INDUSTRIES, missingNeeds } from '#src/v3/rules';
import { reorganizeBlock } from '#src/v3/reorganize';
import { openingBlock } from '#src/v3/research';
import { openTiles } from '#src/v3/settlement';
import type { Decision, GameState } from '#src/v3/state';
import type { ActionSlot, Holding, Player } from '#src/v3/types';

const SLOTS: ActionSlot[] = ['research', 'acquire', 'operate', 'finance', 'exit'];

/** Every way to pick `size` items out of the list, in the list's order. */
function combinations<T>(items: T[], size: number): T[][] {
  if (size === 0) return [[]];
  if (items.length < size) return [];
  const [first, ...rest] = items;
  return [
    ...combinations(rest, size - 1).map(combo => [first, ...combo]),
    ...combinations(rest, size),
  ];
}

function driverPlays(player: Player, cardId: string): TurnAction[] {
  const card = cardOf(cardId);
  if (card.kind !== 'driver') return [];
  const owned = player.holdings.map(holding => holding.cardId);
  if (['wc', 'dd'].includes(card.type)) return [{ kind: 'playDriver', cardId }];
  if (card.type === 'syn')
    return owned.flatMap(target =>
      owned
        .filter(customer => customer !== target)
        .map(customer => ({ kind: 'playDriver' as const, cardId, target, customer }))
    );
  return owned.map(target => ({ kind: 'playDriver' as const, cardId, target }));
}

/** A buyback for each side of the card that has a dilution marker on it. */
function buybacks(holding: Holding): TurnAction[] {
  const { cardId, diluted, pillMarkers } = holding;
  if (!diluted || pillMarkers === 0) return [{ kind: 'buyback', cardId }];
  return [false, true].map(pillSide => ({ kind: 'buyback', cardId, pillSide }));
}

/** Every card in the market that is bought on the spot, with and without 流动性折价. */
function directBuys(state: GameState): TurnAction[] {
  return (['companies', 'flagships'] as const).flatMap(section =>
    sectionOf(state, section).flatMap((cardId, marketIndex) =>
      cardId === null
        ? []
        : [
            { kind: 'buyDirect' as const, section, marketIndex },
            { kind: 'buyDirect' as const, section, marketIndex, illiquidity: true },
          ]
    )
  );
}

/** Flagships are among them, so that the table can say why none can be researched. */
function marketResearch(state: GameState): TurnAction[] {
  return [
    ...state.market.map((_, marketIndex) => ({
      kind: 'researchMarket' as const,
      marketIndex,
    })),
    ...(['drivers', 'flagships'] as const).flatMap(section =>
      sectionOf(state, section).map((_, marketIndex) => ({
        kind: 'researchMarket' as const,
        section,
        marketIndex,
      }))
    ),
  ];
}

function skillUses(player: Player, cardId: string): TurnAction[] {
  const card = companyOf(cardId);
  if (card.skillType !== 'active') return [];
  const owned = player.holdings.map(holding => holding.cardId);
  if (card.skill === 'analyst')
    return INDUSTRIES.flatMap(industry =>
      [true, false].map(up => ({ kind: 'useSkill' as const, cardId, industry, up }))
    );
  if (card.skill === 'mgmt')
    return owned.map(target => ({ kind: 'useSkill' as const, cardId, target }));
  return [{ kind: 'useSkill', cardId }];
}

function orderChoices(state: GameState, index: number): TurnAction[] {
  const player = state.players[index];
  const choices: TurnAction[] = [];
  for (const holding of player.holdings) {
    for (const need of Object.keys(holding.orders) as (keyof typeof holding.orders)[])
      choices.push({ kind: 'cancelOrder', cardId: holding.cardId, need });
    for (const need of missingNeeds(player, holding))
      for (const [supplier, other] of state.players.entries())
        for (const candidate of other.holdings)
          if (supplier !== index && companyOf(candidate.cardId).provides.includes(need))
            choices.push({
              kind: 'order',
              cardId: holding.cardId,
              need,
              supplier,
              supplierCardId: candidate.cardId,
            });
  }
  return choices;
}

/** What a 恶意收购 card in hand allows: an offer at each number of pill markers, or a swap. */
function raidChoices(state: GameState, index: number): TurnAction[] {
  if (!driverIn(state.players[index].hand, 'raid')) return [];
  const levels = Array.from({ length: P.PILL_MAX }, (_, level) => level);
  const offers = state.players.flatMap((owner, ownerIndex) =>
    ownerIndex === index
      ? []
      : owner.holdings.flatMap(holding =>
          levels.map(level => ({
            kind: 'hostile' as const,
            owner: ownerIndex,
            cardId: holding.cardId,
            offer:
              hostileFloor(state, owner, holding) +
              level * pillStep(owner, holding),
          }))
        )
  );
  return [...offers, { kind: 'discardRaid' }];
}

/** Every report the player could open now. All of these are legal, so none needs trying out. */
function openings(state: GameState, index: number): TurnAction[] {
  const player = state.players[index];
  if (state.turn?.slot !== null || player.usedSlots.includes('research')) return [];
  return player.hand.flatMap(cardId =>
    (['short', 'long'] as const).flatMap(direction =>
      INDUSTRIES.flatMap(industry =>
        P.STAKES.map(stake => ({ cardId, industry, direction, stake }))
      )
    )
  )
    .filter(opening => openingBlock(state, player, opening) === null)
    .map(opening => ({ kind: 'openReport' as const, ...opening }));
}

function reorganizing(state: GameState, index: number): TurnAction[] {
  return reorganizeBlock(state, index) === null ? [{ kind: 'reorganize' }] : [];
}

function turnCandidates(state: GameState, index: number): TurnAction[] {
  const player = state.players[index];
  const owned = player.holdings.map(holding => holding.cardId);
  const companies = player.hand.filter(isCompany);
  const drivers = player.hand.filter(cardId => !isCompany(cardId));
  return [
    ...SLOTS.map(slot => ({ kind: 'pass' as const, slot })),
    ...marketResearch(state),
    { kind: 'researchDeck' },
    ...openings(state, index),
    ...reorganizing(state, index),
    ...companies.flatMap(cardId => [
      { kind: 'acquire' as const, cardId },
      { kind: 'acquire' as const, cardId, illiquidity: true },
    ]),
    ...directBuys(state),
    ...raidChoices(state, index),
    ...drivers.flatMap(cardId => driverPlays(player, cardId)),
    ...owned.flatMap(cardId => skillUses(player, cardId)),
    ...owned.flatMap(cardId => [
      { kind: 'accelerate' as const, cardId },
      { kind: 'issueDebt' as const, cardId },
      { kind: 'issueEquity' as const, cardId },
      { kind: 'repay' as const, cardId },
      { kind: 'sell' as const, cardId },
      { kind: 'sell' as const, cardId, controlPremium: true },
      { kind: 'liquidate' as const, cardId },
    ]),
    ...player.holdings.flatMap(buybacks),
    ...orderChoices(state, index),
    { kind: 'endTurn' },
  ];
}

function bidChoices(state: GameState, decision: Decision): DecisionAction[] {
  if (decision.kind !== 'bid') return [];
  const { high } = decision;
  const floor = high ? high.amount + P.BID_STEP : P.BID_MIN;
  const { cash } = state.players[decision.playerIndex];
  const amounts = [floor, floor + 5, floor + 15].filter(amount => amount <= cash);
  return [
    { kind: 'bid', amount: null },
    ...amounts.map(amount => ({ kind: 'bid' as const, amount })),
  ];
}

/** The lowest raise and two above it that the player can pay; any higher number is legal too. */
function raiseChoices(
  state: GameState,
  decision: Extract<Decision, { kind: 'raise' }>
): DecisionAction[] {
  const { playerIndex, purchase, high } = decision;
  const player = state.players[playerIndex];
  const price = directPrice(state, player, purchase.section, purchase.cardId);
  const floor = lowestRaise(high);
  const amounts = [floor, floor + 5, floor + 15].filter(
    amount => price + amount <= player.cash
  );
  return [
    { kind: 'raise', amount: null },
    ...amounts.map(amount => ({ kind: 'raise' as const, amount })),
  ];
}

/** The lowest offer, one half way and the highest; any whole number between is legal too. */
function offerChoices({ ask, most }: Extract<Decision, { kind: 'offer' }>): DecisionAction[] {
  const amounts = [ask + 1, Math.floor((ask + 1 + most) / 2), most];
  return [
    { kind: 'offer', amount: null },
    ...[...new Set(amounts)].map(amount => ({ kind: 'offer' as const, amount })),
  ];
}

function decisionCandidates(state: GameState, decision: Decision): DecisionAction[] {
  const player = state.players[decision.playerIndex];
  const owned = player.holdings.map(holding => holding.cardId);
  switch (decision.kind) {
    case 'founder':
      return decision.options.map(cardId => ({ kind: 'founder', cardId }));
    case 'bid':
      return bidChoices(state, decision);
    case 'answerBid':
      return [true, false].map(match => ({ kind: 'answerBid', match }));
    case 'raise':
      return raiseChoices(state, decision);
    case 'answerRaise':
      return [true, false].map(match => ({ kind: 'answerRaise', match }));
    case 'keep':
      return combinations(decision.options, decision.keep).map(cardIds => ({
        kind: 'keep',
        cardIds,
      }));
    case 'follow':
      return [null, ...P.STAKES].map(amount => ({ kind: 'follow', amount }));
    case 'offer':
      return offerChoices(decision);
    case 'pickOffer':
      return [
        { kind: 'pickOffer', buyer: null },
        ...decision.offers.map(offer => ({
          kind: 'pickOffer' as const,
          buyer: offer.playerIndex,
        })),
      ];
    case 'reorgBuy':
      return decision.options.map(cardId => ({ kind: 'reorgBuy', cardId }));
    case 'pickMarket':
      return [
        { kind: 'pickMarket', marketIndex: null },
        ...state.market.map((_, marketIndex) => ({
          kind: 'pickMarket' as const,
          marketIndex,
        })),
      ];
    case 'lender':
      return [
        { kind: 'lender', cardId: null },
        ...owned.map(cardId => ({ kind: 'lender' as const, cardId })),
      ];
    case 'takeover':
      return [true, false].map(accept => ({ kind: 'takeover', accept }));
    case 'spinout':
      return owned.map(cardId => ({ kind: 'spinout', cardId }));
    case 'reinvest':
      return [
        { kind: 'finishReinvest' },
        ...owned.flatMap(cardId =>
          [
            {},
            { compound: true },
            { spill: true },
            { compound: true, spill: true },
          ].map(discounts => ({ kind: 'reinvest' as const, cardId, ...discounts }))
        ),
      ];
    case 'default':
      return owned.map(cardId => ({ kind: 'default', cardId }));
    case 'tile':
      return openTiles(player).flatMap(tile =>
        (TILES.find(spec => spec.id === tile)?.sides ?? []).map(side => ({
          kind: 'tile' as const,
          tile,
          side: side.id,
        }))
      );
    case 'discard':
      return combinations(player.hand, decision.count).map(cardIds => ({
        kind: 'discard',
        cardIds,
      }));
  }
}

/** Every action worth trying for the player the game is waiting for; not all are legal. */
export function candidateActions(state: GameState): Action[] {
  const [decision] = state.pending;
  if (decision) return decisionCandidates(state, decision);
  const index = awaitedPlayer(state);
  return index === null ? [] : turnCandidates(state, index);
}

export type Option = { action: Offered; next: GameState };

/**
 * There can be hundreds of ways to open a report, all known to be legal, so the state each
 * leads to is only worked out when somebody asks for it.
 */
function openingOption(state: GameState, index: number, action: Action): Option {
  return {
    // A report is final by the rules, whoever can follow it.
    action: { ...action, final: 'rule' },
    get next() {
      return applyAction(state, index, action);
    },
  };
}

/**
 * Looks one move ahead for the client: whether the move could be taken back, and whether a
 * sale will first be put to the other players.
 */
function flagged(state: GameState, index: number, action: Action, next: GameState): Offered {
  const final = whyFinal(state, next, index, action.kind);
  const offered: Offered = final ? { ...action, final } : action;
  return offered.kind === 'sell' && next.pending[0]?.kind === 'offer'
    ? { ...offered, asks: true }
    : offered;
}

/** A candidate the rules said no to, with the engine's own words for why. */
export type Refused = { action: Action; error: string };

/** The legal actions of the awaited player, each with the state it leads to. */
export function legalOptions(state: GameState): Option[] {
  return surveyMoves(state).options;
}

/**
 * Every candidate of the awaited player, sorted into what is legal and what is not. The
 * refusals let the table say why a card cannot be chosen.
 */
export function surveyMoves(state: GameState): { options: Option[]; refused: Refused[] } {
  const index = awaitedPlayer(state);
  if (index === null) return { options: [], refused: [] };
  const options: Option[] = [];
  const refused: Refused[] = [];
  for (const action of candidateActions(state)) {
    if (action.kind === 'openReport') {
      options.push(openingOption(state, index, action));
      continue;
    }
    try {
      const next = applyAction(state, index, action);
      options.push({ action: flagged(state, index, action, next), next });
    } catch (error) {
      // An illegal candidate; the rules said no.
      refused.push({ action, error: error instanceof Error ? error.message : '' });
    }
  }
  return { options, refused };
}

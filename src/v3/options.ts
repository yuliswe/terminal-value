import { hostileFloor, pillStep } from '#src/v3/acquire';
import { cardOf, companyOf, driverIn, isCompany } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { TILES } from '#src/v3/data/tiles';
import { applyAction, awaitedPlayer } from '#src/v3/game';
import type { Action, DecisionAction, TurnAction } from '#src/v3/game';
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

/** The sides of dilution marker on a company, as 回购 names them. */
function dilutionSides(holding: Holding): boolean[] {
  return [
    ...(holding.diluted ? [false] : []),
    ...(holding.pillMarkers > 0 ? [true] : []),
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
  if (card.skill === 'buyback')
    return player.holdings.flatMap(holding =>
      dilutionSides(holding).map(pillSide => ({
        kind: 'useSkill' as const,
        cardId,
        target: holding.cardId,
        pillSide,
      }))
    );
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
    ...state.market.map((_, marketIndex) => ({
      kind: 'researchMarket' as const,
      marketIndex,
    })),
    { kind: 'researchDeck' },
    ...openings(state, index),
    ...reorganizing(state, index),
    ...companies.flatMap(cardId => [
      { kind: 'acquire' as const, cardId },
      { kind: 'acquire' as const, cardId, illiquidity: true },
    ]),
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
    ...orderChoices(state, index),
    { kind: 'endTurn' },
    ...state.milestoneRow.map(claim => ({ kind: 'endTurn' as const, claim })),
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

export type Option = { action: Action; next: GameState };

/**
 * There can be hundreds of ways to open a report, all known to be legal, so the state each
 * leads to is only worked out when somebody asks for it.
 */
function openingOption(state: GameState, index: number, action: Action): Option {
  return {
    action,
    get next() {
      return applyAction(state, index, action);
    },
  };
}

/** Tells the client when a sale will first be put to the other players. */
function flagged(action: Action, next: GameState): Action {
  return action.kind === 'sell' && next.pending[0]?.kind === 'offer'
    ? { ...action, asks: true }
    : action;
}

/** The legal actions of the awaited player, each with the state it leads to. */
export function legalOptions(state: GameState): Option[] {
  const index = awaitedPlayer(state);
  if (index === null) return [];
  const options: Option[] = [];
  for (const action of candidateActions(state)) {
    if (action.kind === 'openReport') {
      options.push(openingOption(state, index, action));
      continue;
    }
    try {
      const next = applyAction(state, index, action);
      options.push({ action: flagged(action, next), next });
    } catch {
      // An illegal candidate; the rules said no.
    }
  }
  return options;
}

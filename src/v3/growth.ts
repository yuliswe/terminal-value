import { companyOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { drawDrivers, nameOf, note } from '#src/v3/effects';
import { moveMultiple } from '#src/v3/macro';
import {
  hasSkill,
  stageOf,
  supplyOf,
  trackLength,
  upgradesOf,
} from '#src/v3/rules';
import type { GameState } from '#src/v3/state';
import type { Holding, Seat } from '#src/v3/types';

/** Whether the next cell is one that upgrades the company. */
function nextCellUpgrades(holding: Holding): boolean {
  const card = companyOf(holding.cardId);
  const next = holding.growth + 1;
  if (card.stage === 'S')
    return next === card.steps1 || next === card.steps1 + card.steps2;
  return card.stage === 'G' && next === card.steps1;
}

/** Why the company cannot walk a cell right now, or null when it can. */
export function stepBlock(
  seat: Seat,
  holding: Holding
): 'full' | 'cap' | 'needs' | null {
  if (holding.growth >= trackLength(seat, holding)) return 'full';
  if (holding.stepsThisYear >= P.STEP_CAP) return 'cap';
  if (nextCellUpgrades(holding) && !supplyOf(seat, holding).complete)
    return 'needs';
  return null;
}

function onUpgrade(
  state: GameState,
  playerIndex: number,
  holding: Holding
): void {
  const player = state.players[playerIndex];
  const card = companyOf(holding.cardId);
  const mature = stageOf(holding) === 'M';
  note(
    state,
    playerIndex,
    `${card.name}升级为${mature ? '成熟期' : '成长期'}`
  );
  if (hasSkill(player, holding, 'oplev')) holding.efficiency += 1;
  if (card.industry === 'H' && mature) holding.patents = 3;
  if (hasSkill(player, holding, 'rerate'))
    moveMultiple(state, card.industry, 1);
  if (hasSkill(player, holding, 'ip')) drawDrivers(state, playerIndex, 2);
  if (hasSkill(player, holding, 'spinout') && player.holdings.length > 1)
    state.pending.unshift({
      kind: 'spinout',
      playerIndex,
      sourceCardId: holding.cardId,
    });
  if (mature && hasSkill(player, holding, 'cross'))
    for (const other of player.holdings) {
      const stage = stageOf(other);
      const young = stage === 'S' || stage === 'G';
      if (other !== holding && young && stepBlock(player, other) === null)
        growStep(state, playerIndex, other);
    }
}

/** Walks one cell on the growth track and carries out whatever that sets off. */
export function growStep(
  state: GameState,
  playerIndex: number,
  holding: Holding
): void {
  const player = state.players[playerIndex];
  if (stepBlock(player, holding) !== null)
    throw new Error(`${nameOf(holding.cardId)} cannot grow right now`);
  const before = upgradesOf(holding);
  holding.growth += 1;
  holding.stepsThisYear += 1;
  if (hasSkill(player, holding, 'franchise')) player.cash += 3;
  if (upgradesOf(holding) === before) return;
  holding.raisedHere = true;
  onUpgrade(state, playerIndex, holding);
}

/** 技术转让: the upgraded company's owner picks another company for an efficiency marker. */
export function chooseSpinout(state: GameState, cardId: string): void {
  const [decision] = state.pending;
  if (decision?.kind !== 'spinout') throw new Error('No transfer to place');
  if (cardId === decision.sourceCardId)
    throw new Error('The marker goes on another company');
  const player = state.players[decision.playerIndex];
  const target = player.holdings.find(held => held.cardId === cardId);
  if (!target) throw new Error('Not your company');
  target.efficiency += 1;
  state.pending.shift();
}

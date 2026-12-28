import { BASELINE } from '#src/game/constants';
import { actingPlayer, applyAction } from '#src/game/engine';
import { toView } from '#src/game/view';
import type { GameState } from '#src/game/types';
import {
  act,
  companyId,
  driverId,
  newGame,
  turn,
  withHand,
  withHolding,
  withPlayer,
} from '#tests/helpers';

/** Everything players can see or own, without the log and the undo bookkeeping. */
function table(state: GameState) {
  const { players, deck, discard, market, multiples, turn: current } = state;
  return { players, deck, discard, market, multiples, stage: current.stage };
}

describe('confirming the end of a turn', () => {
  it('keeps the turn with the player until they confirm', () => {
    const state = newGame(3);
    const me = state.turn.playerIndex;
    const passed = act(state, { type: 'pass', slot: 'finance' });
    expect(passed.turn).toMatchObject({
      playerIndex: me,
      stage: { kind: 'confirm' },
    });
    expect(actingPlayer(passed)).toBe(me);
    const ended = act(passed, { type: 'endTurn' });
    expect(ended.turn).toMatchObject({
      playerIndex: (me + 1) % 3,
      stage: { kind: 'choose' },
      actionsDone: 1,
    });
  });

  it('cannot end a turn before the main action is finished', () => {
    const state = newGame();
    expect(() => act(state, { type: 'endTurn' })).toThrow('现在不能做这个动作');
    const operating = act(state, { type: 'operate' });
    expect(() => act(operating, { type: 'endTurn' })).toThrow(
      '现在不能做这个动作'
    );
  });
});

describe('taking a turn back', () => {
  it('restores cash, companies, hand and multiples after a purchase', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    const cardId = companyId('蜂巢数据');
    const state = withHand(start, me, [cardId]);
    const bought = act(state, { type: 'acquire', cardId });
    expect(bought.turn.canUndo).toBe(true);
    expect(bought.multiples.tech).toBe(BASELINE.tech + 1);
    const undone = act(bought, { type: 'undo' });
    expect(table(undone)).toEqual(table(state));
    expect(undone.turn.canUndo).toBe(false);
    expect(undone.log[undone.log.length - 1].text).toContain('撤销');
    const again = turn(undone, { type: 'pass', slot: 'acquire' });
    expect(again.players[me].holdings).toHaveLength(0);
  });

  it('goes back to the start of the turn from the middle of an operate action', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    const state = withPlayer(withHolding(start, me, '蜂巢数据'), me, {
      cash: 40,
    });
    const cardId = companyId('蜂巢数据');
    let working = act(state, { type: 'operate' });
    working = act(working, { type: 'reinvest', cardId });
    working = act(working, { type: 'reinvest', cardId });
    expect(working.players[me].cash).toBe(32);
    const undone = act(working, { type: 'undo' });
    expect(table(undone)).toEqual(table(state));
    expect(undone.players[me].usedSlots).toEqual([]);
  });

  it('has nothing to undo at the start of a turn, and nothing after the turn is confirmed', () => {
    const state = newGame(2);
    expect(() => act(state, { type: 'undo' })).toThrow('没有可以撤销的行动');
    const ended = turn(state, { type: 'pass', slot: 'finance' });
    expect(ended.checkpoint).toBeNull();
    expect(() => act(ended, { type: 'undo' })).toThrow('没有可以撤销的行动');
  });

  it('is only for the player whose turn it is', () => {
    const state = newGame(3);
    const me = state.turn.playerIndex;
    const passed = act(state, { type: 'pass', slot: 'finance' });
    expect(() => applyAction(passed, (me + 1) % 3, { type: 'undo' })).toThrow(
      '还没轮到你'
    );
  });

  it('takes back a milestone marker, and the end of the game it triggered', () => {
    const start = newGame(3);
    const me = start.turn.playerIndex;
    let state = start;
    for (const name of [
      '蜂巢数据',
      '北辰游戏',
      '光年支付',
      '星图软件',
      '极点云',
    ])
      state = withHolding(state, me, name);
    state.milestones = [
      'scale',
      'capital',
      'leader',
      'star',
      'steady',
      'lifecycle',
      'cashCow',
    ];
    state.players[me].milestones = ['capital', 'leader', 'star', 'steady'];
    const claimed = act(act(state, { type: 'pass', slot: 'exit' }), {
      type: 'claim',
      milestone: 'scale',
    });
    expect(claimed.trigger).toBe(me);
    const undone = act(claimed, { type: 'undo' });
    expect(undone.trigger).toBeNull();
    expect(undone.claims.scale ?? []).toEqual([]);
    expect(undone.players[me].milestones).toHaveLength(4);
  });
});

describe('what cannot be taken back', () => {
  it('a card taken from the market, once the new cards have been seen', () => {
    const state = newGame();
    const researched = act(state, {
      type: 'research',
      source: 'market',
      marketIndex: 0,
    });
    expect(researched.turn.canUndo).toBe(false);
    expect(() => act(researched, { type: 'undo' })).toThrow(
      '没有可以撤销的行动'
    );
  });

  it('a draw from the deck: undo returns to the choice of which card to discard', () => {
    const state = newGame();
    const me = state.turn.playerIndex;
    const drawn = act(state, { type: 'research', source: 'deck' });
    expect(drawn.turn.canUndo).toBe(false);
    const { stage } = drawn.turn;
    if (stage.kind !== 'researchKeep') throw new Error('unreachable');
    const kept = act(drawn, { type: 'researchKeep', discard: stage.cards[0] });
    expect(kept.turn.canUndo).toBe(true);
    const undone = act(kept, { type: 'undo' });
    expect(undone.turn.stage).toEqual({
      kind: 'researchKeep',
      cards: stage.cards,
    });
    expect(undone.players[me].hand).toEqual(state.players[me].hand);
    expect(undone.deck).toEqual(drawn.deck);
  });

  it('due diligence: undo goes back to just after the draw, never before it', () => {
    const start = newGame();
    const me = start.turn.playerIndex;
    let state = withPlayer(withHolding(start, me, '蜂巢数据'), me, {
      cash: 40,
    });
    state = withHand(state, me, [driverId('dueDiligence')]);
    const cardId = companyId('蜂巢数据');
    let working = act(state, { type: 'operate' });
    working = act(working, { type: 'reinvest', cardId });
    const drawn = act(working, {
      type: 'playDriver',
      cardId: driverId('dueDiligence'),
    });
    expect(drawn.turn.canUndo).toBe(false);
    const more = act(drawn, { type: 'reinvest', cardId });
    expect(more.players[me].holdings[0].growth).toBe(2);
    const undone = act(more, { type: 'undo' });
    expect(undone.players[me].holdings[0].growth).toBe(1);
    expect(undone.players[me].hand).toEqual(drawn.players[me].hand);
    expect(undone.players[me].cash).toBe(36);
    expect(undone.turn.stage.kind).toBe('operate');
  });
});

describe('the checkpoint is private', () => {
  it('never reaches a player, since it holds every hand and the deck order', () => {
    const state = act(newGame(), { type: 'pass', slot: 'finance' });
    expect(state.checkpoint).not.toBeNull();
    const view = toView(state, state.turn.playerIndex);
    expect(view).not.toHaveProperty('checkpoint');
    expect(view.turn.canUndo).toBe(true);
  });
});

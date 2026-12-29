import { type ReactNode, useState } from 'react';
import { HelpMark } from '#src/client/help/Help';
import { BackButtons } from '#src/client/v3/actions/BackButtons';
import { claimable, EndTurn } from '#src/client/v3/actions/EndTurn';
import { ReorgButton, ReorgQuestion } from '#src/client/v3/actions/Reorganize';
import { classes, SLOT_NAMES, SLOTS } from '#src/client/v3/labels';
import { type OnAction, optionsOf } from '#src/client/v3/options';
import type { TurnStart } from '#src/client/v3/score/turnStart';
import { waysBack } from '#src/client/v3/select/goBack';
import {
  openSlots,
  orderCount,
  unfinished,
} from '#src/client/v3/select/mode';
import type { Selection } from '#src/client/v3/select/useSelection';
import { SlotPanel } from '#src/client/v3/SlotPanel';
import { roundOf } from '#src/client/v3/waiting';
import { P } from '#src/v3/data/params';
import type { ActionSlot } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

function SlotButtons({
  game,
  me,
  onEnter,
}: {
  game: GameView;
  me: number;
  onEnter: (slot: ActionSlot) => void;
}) {
  const current = unfinished(game);
  const open = openSlots(game);
  const used = game.trigger === null ? game.players[me].usedSlots : [];
  const noteOf = (slot: ActionSlot): string => {
    if (slot === current) return '继续';
    return used.includes(slot) || slot === game.turn?.slot ? '已用' : '';
  };
  return (
    <div className='tabs'>
      {SLOTS.map(slot => {
        const note = noteOf(slot);
        return (
          <button
            key={slot}
            className='tab'
            disabled={!open.includes(slot)}
            onClick={() => onEnter(slot)}
          >
            {SLOT_NAMES[slot]}
            {note && <small> {note}</small>}
          </button>
        );
      })}
    </div>
  );
}

function BarHead({ game, me }: { game: GameView; me: number }) {
  return (
    <>
      <span className='bar-tag your-turn'>轮到你了</span>
      <span className='bar-cash'>
        现金 <b>{game.players[me].cash}</b> ·{' '}
        {game.trigger === null
          ? `今年第 ${roundOf(game)} / ${P.NACT} 个行动`
          : '终局已触发，最后一个行动，五种任选'}
      </span>
    </>
  );
}

function TurnButtons({
  game,
  ending,
  onOrders,
  onEnd,
  children,
}: {
  game: GameView;
  /** Whether the last look before the end of the turn is open. */
  ending: boolean;
  onOrders: () => void;
  onEnd: () => void;
  /** The buttons that go back, before the one that ends the turn. */
  children?: ReactNode;
}) {
  const orders = orderCount(game);
  const mayEnd = optionsOf(game, 'endTurn').length > 0;
  return (
    <div className='turn-buttons'>
      <button
        className='bar-button orders-toggle'
        disabled={orders === 0}
        onClick={onOrders}
      >
        外购 · {orders} 个
      </button>
      {children}
      <button
        className={classes('bar-button end-turn', ending && 'chosen')}
        disabled={!mayEnd}
        onClick={onEnd}
      >
        结束回合
        {claimable(game).length > 0 && <small> 可拿里程碑</small>}
      </button>
    </div>
  );
}

/** What is open under the bar. */
type Panel = 'end' | 'reorg' | null;

/** The viewer's turn in one line. An action goes on to choosing its cards on the table. */
export function ActionBar({
  game,
  me,
  turnStart,
  selection,
  onAction,
}: {
  game: GameView;
  me: number;
  turnStart: TurnStart | null;
  selection: Selection;
  onAction: OnAction;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const { enter } = selection;
  const { onStep, onRestart } = waysBack(game, selection, onAction);
  const close = (): void => setPanel(null);
  const switchTo = (next: Panel): void => setPanel(panel === next ? null : next);
  return (
    <div className='action-bar'>
      <BarHead game={game} me={me} />
      <SlotButtons game={game} me={me} onEnter={enter} />
      <ReorgButton game={game} onOpen={() => switchTo('reorg')} />
      <span className='bar-divider' />
      <TurnButtons
        game={game}
        ending={panel === 'end'}
        onOrders={() => enter('orders')}
        onEnd={() => switchTo('end')}
      >
        <BackButtons onStep={panel ? close : onStep} onRestart={onRestart} />
      </TurnButtons>
      <HelpMark topic='turn' />
      {panel === 'reorg' && (
        <SlotPanel>
          <ReorgQuestion game={game} onAction={onAction} onClose={close} />
        </SlotPanel>
      )}
      {panel === 'end' && (
        <SlotPanel>
          <EndTurn
            game={game}
            me={me}
            turnStart={turnStart}
            onAction={onAction}
            onClose={close}
          />
        </SlotPanel>
      )}
    </div>
  );
}

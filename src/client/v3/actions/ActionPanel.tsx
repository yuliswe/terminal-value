import { type ComponentType, useState } from 'react';
import { Help, HelpMark } from '#src/client/help/Help';
import { AcquireForm, HandPurchases } from '#src/client/v3/actions/AcquireForm';
import { EndTurn } from '#src/client/v3/actions/EndTurn';
import { ExitForm } from '#src/client/v3/actions/ExitForm';
import { FinanceForm } from '#src/client/v3/actions/FinanceForm';
import type { FormProps } from '#src/client/v3/actions/form';
import { OperateForm } from '#src/client/v3/actions/OperateForm';
import { Orders } from '#src/client/v3/actions/Orders';
import { ResearchForm } from '#src/client/v3/actions/ResearchForm';
import { useAskTwice } from '#src/client/v3/actions/useAskTwice';
import { classes, SLOT_NAMES, SLOTS } from '#src/client/v3/labels';
import {
  hasOptionsIn,
  type OnAction,
  optionsOf,
} from '#src/client/v3/options';
import { TurnDelta } from '#src/client/v3/score/TurnDelta';
import type { TurnStart } from '#src/client/v3/score/turnStart';
import type { ActionSlot } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

const FORMS: Record<ActionSlot, ComponentType<FormProps>> = {
  research: ResearchForm,
  acquire: AcquireForm,
  operate: OperateForm,
  finance: FinanceForm,
  exit: ExitForm,
};

function SlotTabs({
  game,
  me,
  slot,
  onChoose,
}: {
  game: GameView;
  me: number;
  slot: ActionSlot | null;
  onChoose: (slot: ActionSlot) => void;
}) {
  const open = optionsOf(game, 'pass').map(option => option.slot);
  const used = game.trigger === null ? game.players[me].usedSlots : [];
  return (
    <div className='tabs'>
      {SLOTS.map(candidate => (
        <button
          key={candidate}
          className={classes('tab', slot === candidate && 'chosen')}
          disabled={!open.includes(candidate)}
          onClick={() => onChoose(candidate)}
        >
          {SLOT_NAMES[candidate]}
          {used.includes(candidate) && '（已用）'}
        </button>
      ))}
    </div>
  );
}

function PassLink({ game, slot, send }: FormProps & { slot: ActionSlot }) {
  const pass = optionsOf(game, 'pass').find(option => option.slot === slot);
  if (!pass) return null;
  return (
    <button className='link pass' onClick={() => send(pass, '空过')}>
      空过：只把圆片放在「{SLOT_NAMES[slot]}」，什么都不做
    </button>
  );
}

function SlotForm(props: FormProps & { slot: ActionSlot }) {
  const { game, slot } = props;
  const Form = FORMS[slot];
  return (
    <>
      <Form {...props} />
      {!hasOptionsIn(game, slot) && (
        <p className='muted'>
          现在没有能做的「{SLOT_NAMES[slot]}」。{' '}
          <Help topic={slot}>看看它的条件</Help>
        </p>
      )}
      <PassLink {...props} slot={slot} />
    </>
  );
}

/** No action taken yet: pick one of the five. */
function ChooseAction(props: FormProps) {
  const { game, me } = props;
  const [slot, setSlot] = useState<ActionSlot | null>(null);
  return (
    <>
      <SlotTabs game={game} me={me} slot={slot} onChoose={setSlot} />
      {game.trigger !== null && (
        <p className='notice'>
          终局已经触发，这是你的最后一个行动，五个行动任选。行业倍数不再变动。{' '}
          <HelpMark topic='endgame' />
        </p>
      )}
      {slot ? (
        <SlotForm {...props} slot={slot} />
      ) : (
        <p className='muted'>
          选一个行动。每个行动每年只能用一次。{' '}
          <Help topic='turn'>行动怎么做</Help>
        </p>
      )}
    </>
  );
}

/** The action is under way or done: what it still allows. */
function Continue(props: FormProps & { slot: ActionSlot }) {
  const { game, slot } = props;
  if (game.turn?.freeAcquire)
    return (
      <div className='form'>
        <p className='notice'>
          退出之后，你可以立即从手牌收购一家公司，不占行动。不买就直接结束回合。{' '}
          <HelpMark topic='swap' />
        </p>
        <HandPurchases {...props} />
      </div>
    );
  if (game.turn?.closed || !hasOptionsIn(game, slot))
    return <p className='muted'>「{SLOT_NAMES[slot]}」做完了。</p>;
  return <SlotForm {...props} slot={slot} />;
}

function Undo({ game, onAction }: { game: GameView; onAction: OnAction }) {
  if (!game.canUndo) return null;
  return (
    <button className='undo' onClick={() => onAction({ kind: 'undo' })}>
      ↩ 撤销，重新来
    </button>
  );
}

/** What the player whose turn it is can do right now. */
export function ActionPanel({
  game,
  me,
  turnStart,
  onAction,
}: {
  game: GameView;
  me: number;
  turnStart: TurnStart | null;
  onAction: OnAction;
}) {
  const { send, question } = useAskTwice(game, onAction);
  const form = { game, me, send };
  const slot = game.turn?.slot ?? null;
  return (
    <>
      {slot && turnStart && <TurnDelta game={game} me={me} start={turnStart} />}
      {question}
      {/* Hidden, not removed: going back finds the form as it was left. */}
      <div hidden={question !== null}>
        {slot ? <Continue {...form} slot={slot} /> : <ChooseAction {...form} />}
        <Orders {...form} />
        <Undo game={game} onAction={onAction} />
        {slot && <EndTurn game={game} me={me} onAction={onAction} />}
      </div>
    </>
  );
}

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { HelpMark } from '#src/client/help/Help';
import { finalBecause, type OnAction } from '#src/client/v3/options';
import type { Action } from '#src/v3/game';
import type { GameView } from '#src/v3/view';

type Asked = { action: Action; what: ReactNode; why: string };

/** Sends an action, asking first when it cannot be taken back. */
export type Send = (action: Action, what: ReactNode) => void;
/** Always asks first, giving the reason. */
export type Ask = (action: Action, what: ReactNode, why: string) => void;

function Question({
  asked,
  onConfirm,
  onCancel,
}: {
  asked: Asked;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  // The form it replaces can be long and scrolled down, which would cut the question off.
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div ref={box} className='notice confirm-draw'>
      <div>
        你选了：<strong>{asked.what}</strong>
      </div>
      <div>
        {asked.why}。确认之后不能撤销。 <HelpMark topic='confirm' />
      </div>
      <div className='row'>
        <button className='primary' onClick={onConfirm}>
          确认
        </button>
        <button onClick={onCancel}>再想想</button>
      </div>
    </div>
  );
}

/**
 * The second question before a move that is final. While `question` is not null, show it
 * instead of the form, so it is always in sight however long the form is.
 */
export function useAskTwice(
  game: GameView,
  onAction: OnAction
): { send: Send; ask: Ask; question: ReactNode } {
  const [asked, setAsked] = useState<Asked | null>(null);
  const ask: Ask = (action, what, why) => setAsked({ action, what, why });
  const send: Send = (action, what) => {
    const why = finalBecause(game, action);
    if (why) ask(action, what, why);
    else onAction(action);
  };
  const question = asked && (
    <Question
      asked={asked}
      onConfirm={() => {
        setAsked(null);
        onAction(asked.action);
      }}
      onCancel={() => setAsked(null)}
    />
  );
  return { send, ask, question };
}

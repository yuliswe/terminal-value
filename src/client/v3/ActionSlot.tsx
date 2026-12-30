import { type ReactNode, useState } from 'react';
import { ActionBar } from '#src/client/v3/actions/ActionBar';
import { DecisionPanel } from '#src/client/v3/decisions/DecisionPanel';
import type { OnAction } from '#src/client/v3/options';
import { ScoreSheet } from '#src/client/v3/score/ScoreSheet';
import { winnersText } from '#src/client/v3/score/score';
import type { TurnStart } from '#src/client/v3/score/turnStart';
import { isTableDecision, stageKey } from '#src/client/v3/select/mode';
import { waysBack } from '#src/client/v3/select/goBack';
import { PausedBar, SelectBar } from '#src/client/v3/select/SelectBar';
import type { Selection } from '#src/client/v3/select/useSelection';
import { SlotPanel } from '#src/client/v3/SlotPanel';
import { askedText, waitingText } from '#src/client/v3/waiting';
import type { Decision } from '#src/v3/state';
import type { GameView } from '#src/v3/view';

export type SlotProps = {
  game: GameView;
  turnStart: TurnStart | null;
  selection: Selection;
  onAction: OnAction;
  canReset: boolean;
  onReset: () => void;
};

/** A bar with one panel on it, open until the player folds it to look at the table. */
function FoldingBar({
  className,
  head,
  children,
}: {
  className: string;
  head: ReactNode;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div className={`action-bar ${className}`}>
      {head}
      <button className='bar-button fold' onClick={() => setOpen(!open)}>
        {open ? '收起，看牌桌' : '展开'}
      </button>
      {/* Hidden, not removed: a half-filled form is still there when it opens again. */}
      <div className='fold-body' hidden={!open}>
        <SlotPanel>{children}</SlotPanel>
      </div>
    </div>
  );
}

function DecisionBar({
  game,
  me,
  decision,
  onAction,
}: {
  game: GameView;
  me: number;
  decision: Decision;
  onAction: OnAction;
}) {
  return (
    <FoldingBar
      className='deciding'
      head={
        <>
          <span className='bar-tag your-turn'>轮到你了</span>
          <span className='bar-cash'>
            现金 <b>{game.players[me].cash}</b> · {askedText(decision.kind)}
          </span>
        </>
      }
    >
      <DecisionPanel
        game={game}
        me={me}
        decision={decision}
        onAction={onAction}
      />
    </FoldingBar>
  );
}

function FinishedBar({ game, canReset, onReset }: SlotProps) {
  return (
    <FoldingBar
      className='finished'
      head={
        <>
          <span className='bar-tag'>游戏结束</span>
          <span>{winnersText(game)} 获胜</span>
        </>
      }
    >
      <ScoreSheet game={game} canReset={canReset} onReset={onReset} />
    </FoldingBar>
  );
}

/** What the viewer has to do now: their turn, a decision, or nothing but wait. */
export function ActionSlot(props: SlotProps) {
  const { game, turnStart, selection, onAction } = props;
  if (game.phase === 'finished') return <FinishedBar {...props} />;
  if (game.you === null || game.awaited !== game.you)
    return <p className='waiting'>{waitingText(game)}</p>;
  const { mode } = selection;
  if (mode)
    return (
      <SelectBar
        key={mode}
        game={game}
        me={game.you}
        mode={mode}
        selection={selection}
        onAction={onAction}
      />
    );
  const [decision] = game.pending;
  if (decision && isTableDecision(decision.kind)) {
    const { kind } = decision;
    return (
      <PausedBar
        game={game}
        me={game.you}
        mode={kind}
        onResume={() => selection.enter(kind)}
        ways={waysBack(game, selection, onAction)}
      />
    );
  }
  if (decision)
    return (
      <DecisionBar
        key={`${decision.kind}-${game.year}-${game.log.length}`}
        game={game}
        me={game.you}
        decision={decision}
        onAction={onAction}
      />
    );
  return (
    <ActionBar
      key={stageKey(game)}
      game={game}
      me={game.you}
      turnStart={turnStart}
      selection={selection}
      onAction={onAction}
    />
  );
}

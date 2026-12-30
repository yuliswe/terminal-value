import { HelpMark } from '#src/client/help/Help';
import type { OnAction } from '#src/client/v3/options';
import { TurnDelta } from '#src/client/v3/score/TurnDelta';
import type { TurnStart } from '#src/client/v3/score/turnStart';
import type { GameView } from '#src/v3/view';

/** The last look before the turn ends: what it did to the scores. */
export function EndTurn({
  game,
  me,
  turnStart,
  onAction,
  onClose,
}: {
  game: GameView;
  me: number;
  turnStart: TurnStart | null;
  onAction: OnAction;
  onClose: () => void;
}) {
  return (
    <div className='confirm-end'>
      {turnStart && <TurnDelta game={game} me={me} start={turnStart} />}
      <div className='notice confirm-draw'>
        <div>
          结束回合后轮到下一位，这个回合做过的事都不能再撤销。{' '}
          <HelpMark topic='confirm' />
        </div>
        <div className='row'>
          <button className='primary' onClick={() => onAction({ kind: 'endTurn' })}>
            确认，结束回合
          </button>
          <button onClick={onClose}>再想想</button>
        </div>
      </div>
    </div>
  );
}

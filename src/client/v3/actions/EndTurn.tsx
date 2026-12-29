import { useState } from 'react';
import { Help, HelpMark } from '#src/client/help/Help';
import { milestoneOf, milestonesToEnd } from '#src/client/v3/board/Milestones';
import { classes } from '#src/client/v3/labels';
import { type OnAction, optionsOf } from '#src/client/v3/options';
import { TurnDelta } from '#src/client/v3/score/TurnDelta';
import type { TurnStart } from '#src/client/v3/score/turnStart';
import { P } from '#src/v3/data/params';
import type { MilestoneId } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

/** The milestones the viewer could take by ending the turn now. */
export function claimable(game: GameView): MilestoneId[] {
  return optionsOf(game, 'endTurn').flatMap(option =>
    option.claim ? [option.claim] : []
  );
}

/** Whether taking one more milestone would trigger the end of the game. */
function endsGame(game: GameView, me: number): boolean {
  const held = game.players[me].milestones.length;
  return game.trigger === null && held + 1 >= milestonesToEnd(game);
}

function ClaimChoice({
  ids,
  chosen,
  onChoose,
}: {
  ids: MilestoneId[];
  chosen: MilestoneId | undefined;
  onChoose: (id: MilestoneId | undefined) => void;
}) {
  return (
    <div className='row claims'>
      <span>
        你满足<Help topic='milestone'>里程碑</Help>的条件：
      </span>
      {ids.map(id => (
        <button
          key={id}
          className={classes(chosen === id && 'chosen')}
          onClick={() => onChoose(id)}
        >
          拿「{milestoneOf(id).name}」+{P.MSR_PTS} 分
        </button>
      ))}
      <button
        className={classes(chosen === undefined && 'chosen')}
        onClick={() => onChoose(undefined)}
      >
        这次不拿
      </button>
    </div>
  );
}

/** The last look before the turn ends: what it did to the scores, and what will be taken. */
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
  const ids = claimable(game);
  const last = endsGame(game, me);
  const [choice, setChoice] = useState<{ claim?: MilestoneId } | null>(null);
  // A milestone is taken unless the player says otherwise, except one that ends the game.
  const { claim } = choice ?? { claim: last ? undefined : ids[0] };
  return (
    <div className='confirm-end'>
      {turnStart && (
        <TurnDelta game={game} me={me} start={turnStart} claim={claim} />
      )}
      <div className='notice confirm-draw'>
        <div>
          结束回合后轮到下一位，这个回合做过的事都不能再撤销。{' '}
          <HelpMark topic='confirm' />
        </div>
        {ids.length > 0 && (
          <ClaimChoice
            ids={ids}
            chosen={claim}
            onChoose={id => setChoice({ claim: id })}
          />
        )}
        {claim && last && (
          <p className='warning'>
            这是你的第 {milestonesToEnd(game)} 张里程碑：拿下就
            <Help topic='endgame'>触发终局</Help>
            ，你不再行动，其他人各再做一个行动，然后算分。
          </p>
        )}
        <div className='row'>
          <button
            className='primary'
            onClick={() =>
              onAction(claim ? { kind: 'endTurn', claim } : { kind: 'endTurn' })
            }
          >
            {claim
              ? `拿下「${milestoneOf(claim).name}」，结束回合`
              : '确认，结束回合'}
          </button>
          <button onClick={onClose}>再想想</button>
        </div>
      </div>
    </div>
  );
}

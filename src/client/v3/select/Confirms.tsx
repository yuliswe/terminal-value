import { completed } from '#src/client/v3/select/matching';
import type { GamePlay } from '#src/client/v3/select/plays';
import { finalWarning, playText } from '#src/client/v3/select/playText';
import type { GameView } from '#src/v3/view';

type Labelled = { play: GamePlay; label: string };

/** Moves that read the same do the same, so one button is enough for them. */
function labelled(game: GameView, me: number, plays: GamePlay[]): Labelled[] {
  const byLabel = new Map<string, GamePlay>();
  for (const play of plays) {
    const label = playText({ game, me }, play);
    if (!byLabel.has(label)) byLabel.set(label, play);
  }
  return [...byLabel].map(([label, play]) => ({ label, play }));
}

/** One button for each move the chosen cards make up, each naming it. */
export function Confirms({
  game,
  me,
  plays,
  chosen,
  onPlay,
}: {
  game: GameView;
  me: number;
  plays: GamePlay[];
  chosen: string[];
  onPlay: (play: GamePlay) => void;
}) {
  const ready = labelled(game, me, completed(plays, chosen));
  if (ready.length === 0)
    return (
      <button className='bar-button confirm' disabled>
        确认
      </button>
    );
  return (
    <>
      {ready.map(({ play, label }) => (
        <button
          key={label}
          className='bar-button confirm'
          onClick={() => onPlay(play)}
        >
          {label}
        </button>
      ))}
    </>
  );
}

/** Says so when the chosen move is final. The line keeps its place when there is nothing to say. */
export function FinalWarning({
  game,
  plays,
  chosen,
}: {
  game: GameView;
  plays: GamePlay[];
  chosen: string[];
}) {
  return (
    <p className='pick-notes'>
      {finalWarning(game, completed(plays, chosen)) || '\u00a0'}
    </p>
  );
}

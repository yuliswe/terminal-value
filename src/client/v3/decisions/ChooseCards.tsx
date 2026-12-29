import { type ReactNode, useState } from 'react';
import { BackButtons } from '#src/client/v3/actions/BackButtons';
import { CardView } from '#src/client/v3/cards/CardView';
import type { OnAction } from '#src/client/v3/options';
import { Confirms, FinalWarning } from '#src/client/v3/select/Confirms';
import { selectable, toggled } from '#src/client/v3/select/matching';
import { pickingFrom, PickContext } from '#src/client/v3/select/PickContext';
import { playsOf } from '#src/client/v3/select/plays';
import type { GameView } from '#src/v3/view';

/** Cards that do not lie on the table yet, chosen the same way as those that do. */
export function ChooseCards({
  game,
  me,
  kind,
  cardIds,
  title,
  onAction,
}: {
  game: GameView;
  me: number;
  kind: 'founder' | 'keep';
  cardIds: string[];
  title: ReactNode;
  onAction: OnAction;
}) {
  const [chosen, setChosen] = useState<string[]>([]);
  const plays = playsOf(game, action => action.kind === kind);
  const picking = pickingFrom(selectable(plays, chosen), chosen, cardId =>
    setChosen(toggled(chosen, cardId))
  );
  const shared = { game, me, plays, chosen };
  return (
    <div className='form choose-cards'>
      <h4>{title}</h4>
      <PickContext.Provider value={picking}>
        <div className='cards'>
          {cardIds.map(cardId => (
            <CardView key={cardId} game={game} cardId={cardId} />
          ))}
        </div>
      </PickContext.Provider>
      <div className='row form-end'>
        <Confirms {...shared} onPlay={({ action }) => onAction(action)} />
        <BackButtons
          onStep={
            chosen.length > 0 ? () => setChosen(chosen.slice(0, -1)) : undefined
          }
        />
        <span className='muted'>已选 {chosen.length} 张</span>
      </div>
      <FinalWarning game={game} plays={plays} chosen={chosen} />
    </div>
  );
}

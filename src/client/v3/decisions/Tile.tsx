import { HelpMark } from '#src/client/help/Help';
import { tileOf } from '#src/client/v3/cards/tileAbout';
import { TileRow } from '#src/client/v3/cards/TileCard';
import { ChooseCards } from '#src/client/v3/decisions/ChooseCards';
import type { OnAction } from '#src/client/v3/options';
import { openTiles } from '#src/v3/settlement';
import type { GameView } from '#src/v3/view';

/** Step 9 in years 1, 3 and 5: commit one of the tiles dealt at setup to one side. */
export function Tile({
  game,
  me,
  onAction,
}: {
  game: GameView;
  me: number;
  onAction: OnAction;
}) {
  const player = game.players[me];
  return (
    <ChooseCards
      game={game}
      me={me}
      kind='tile'
      onAction={onAction}
      title={
        <>
          翻定一块理念板块，选一面 <HelpMark topic='philosophy' />
        </>
      }
    >
      <div className='tile-choice'>
        {openTiles(player).map(id => (
          <TileRow key={id} tile={tileOf(id)} fixed={player.sides} player={player.name} />
        ))}
      </div>
    </ChooseCards>
  );
}

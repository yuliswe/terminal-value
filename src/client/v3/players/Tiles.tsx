import { useState } from 'react';
import { Help } from '#src/client/help/Help';
import { Modal } from '#src/client/Modal';
import { faceOf, sideAbout, tileOf } from '#src/client/v3/cards/tileAbout';
import { TileRow } from '#src/client/v3/cards/TileCard';
import { classes } from '#src/client/v3/labels';
import type { GameView, PlayerView } from '#src/v3/view';

/** The viewer's three tiles, only to be read. */
function OwnTiles({ player, onClose }: { player: PlayerView; onClose: () => void }) {
  return (
    <Modal
      className='tiles-modal'
      label='你的投资理念'
      bar={<h2>你的投资理念</h2>}
      onClose={onClose}
    >
      <div className='modal-body'>
        <p>
          三块板块，每块两面选一面。第 1、3、5 年财年结算时各翻定一块；翻定之前两面都不生效。
        </p>
        {player.tiles.map(id => (
          <TileRow key={id} tile={tileOf(id)} fixed={player.sides} player={player.name} />
        ))}
      </div>
    </Modal>
  );
}

function OwnTilesButton({ player }: { player: PlayerView }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className='tiles-open'
        onClick={event => {
          // Not on to the block, which would switch the table.
          event.stopPropagation();
          setOpen(true);
        }}
      >
        投资理念 ›
      </button>
      {open && <OwnTiles player={player} onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * The philosophy sides a player has fixed. The tiles still open are the player's own
 * business: only the viewer's block has a way to them.
 */
export function Tiles({
  game,
  playerIndex,
}: {
  game: GameView;
  playerIndex: number;
}) {
  const player = game.players[playerIndex];
  const mine = game.you === playerIndex;
  if (player.sides.length === 0 && !mine) return null;
  return (
    <div className='tile-chips'>
      {player.sides.map(id => {
        const { side, look } = faceOf(id);
        return (
          <Help
            key={id}
            topic='philosophy'
            className={classes('tile-chip', look)}
            about={sideAbout(id, true, player.name)}
          >
            {side.name}
          </Help>
        );
      })}
      {mine && <OwnTilesButton player={player} />}
    </div>
  );
}

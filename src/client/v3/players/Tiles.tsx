import { Help } from '#src/client/help/Help';
import { TILES } from '#src/v3/data/tiles';
import { openTiles } from '#src/v3/settlement';
import type { SideId, TileSpec } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

type Side = TileSpec['sides'][number];

function sideLines(side: Side): string[] {
  return [
    `${side.name}（${side.english}）`,
    `　加成：${side.gain}`,
    `　放弃：${side.cost}`,
  ];
}

function sideOf(id: SideId): { tile: TileSpec; side: Side } | undefined {
  for (const tile of TILES) {
    const side = tile.sides.find(candidate => candidate.id === id);
    if (side) return { tile, side };
  }
  return undefined;
}

function Committed({ id }: { id: SideId }) {
  const found = sideOf(id);
  if (!found) return null;
  return (
    <Help
      topic='philosophy'
      className='chip phil'
      detail={[found.tile.name, ...sideLines(found.side)]}
    >
      {found.side.name}
    </Help>
  );
}

function OpenTile({ tile }: { tile: TileSpec }) {
  return (
    <Help
      topic='philosophy'
      className='chip phil-open'
      detail={[`${tile.name}，还没有翻定。`, ...tile.sides.flatMap(sideLines)]}
    >
      {tile.name}：{tile.sides.map(side => side.name).join(' / ')}
    </Help>
  );
}

/** The sides a player has committed, and the tiles still open. */
export function Tiles({
  game,
  playerIndex,
}: {
  game: GameView;
  playerIndex: number;
}) {
  const player = game.players[playerIndex];
  const open = TILES.filter(tile => openTiles(player).includes(tile.id));
  return (
    <span className='tile-chips'>
      {player.sides.map(id => (
        <Committed key={id} id={id} />
      ))}
      {game.you === playerIndex
        ? open.map(tile => <OpenTile key={tile.id} tile={tile} />)
        : open.length > 0 && (
            <Help topic='philosophy' className='muted small-text'>
              还有 {open.length} 块理念没翻定
            </Help>
          )}
    </span>
  );
}

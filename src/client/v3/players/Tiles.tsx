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

/** What the popup says about one player's tiles: both sides while a tile is still open. */
function tileDetail(committed: SideId[], open: TileSpec[]): string[] {
  return [
    ...committed.flatMap(id => {
      const found = sideOf(id);
      return found ? [`${found.tile.name}，已经翻定。`, ...sideLines(found.side)] : [];
    }),
    ...open.flatMap(tile => [
      `${tile.name}，还没有翻定。`,
      ...tile.sides.flatMap(sideLines),
    ]),
  ];
}

function openText(open: TileSpec[], own: boolean, committed: number): string {
  if (open.length === 0) return '';
  if (!own) return `还有 ${open.length} 块没翻定`;
  const names = open
    .map(tile => tile.sides.map(side => side.name).join(' / '))
    .join(' · ');
  return `${names}（${committed === 0 ? '都' : '还'}没翻定）`;
}

/** The philosophy sides a player has committed, and the tiles still open. */
export function Tiles({
  game,
  playerIndex,
}: {
  game: GameView;
  playerIndex: number;
}) {
  const player = game.players[playerIndex];
  const own = game.you === playerIndex;
  const open = TILES.filter(tile => openTiles(player).includes(tile.id));
  const committed = player.sides.flatMap(id => sideOf(id)?.side.name ?? []);
  const text = [...committed, openText(open, own, committed.length)]
    .filter(Boolean)
    .join(' · ');
  if (!text) return null;
  return (
    <Help
      topic='philosophy'
      className='phil'
      title={`${player.name} 的投资理念`}
      detail={[
        ...tileDetail(player.sides, own ? open : []),
        ...(!own && open.length > 0 ? [`还有 ${open.length} 块没翻定。`] : []),
      ]}
    >
      {text}
    </Help>
  );
}

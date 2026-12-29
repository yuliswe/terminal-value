import type { About } from '#src/client/help/about';
import { PASSIVE_SCOPE } from '#src/client/help/text/things';
import { TILES } from '#src/v3/data/tiles';
import type { SideId, TileId, TileSpec } from '#src/v3/types';

export type TileFace = {
  tile: TileSpec;
  side: TileSpec['sides'][number];
  other: TileSpec['sides'][number];
  /** The first side of a tile is its dark front, the second its parchment back. */
  look: 'front' | 'back';
};

export function faceOf(id: SideId): TileFace {
  for (const tile of TILES) {
    const [first, second] = tile.sides;
    if (first.id === id) return { tile, side: first, other: second, look: 'front' };
    if (second.id === id) return { tile, side: second, other: first, look: 'back' };
  }
  throw new Error(`No such side: ${id}`);
}

export function tileOf(id: TileId): TileSpec {
  const tile = TILES.find(candidate => candidate.id === id);
  if (!tile) throw new Error(`No such tile: ${id}`);
  return tile;
}

/** The side a tile was fixed to, or undefined while it is open. The other side is then out of the game. */
export function fixedSideOf(tile: TileSpec, fixed: SideId[]): SideId | undefined {
  return tile.sides.find(({ id }) => fixed.includes(id))?.id;
}

/** What the popup on a side says. */
export function sideAbout(id: SideId, fixed: boolean, player: string): About {
  const { tile, side } = faceOf(id);
  return {
    title: side.name,
    english: side.english,
    kind: `投资理念 · ${tile.name} · ${player}`,
    explain: [
      { label: '加成', text: side.gain },
      { label: '放弃', text: side.cost },
      // What the short text of this side leaves open.
      ...(id === 'PAS' ? [PASSIVE_SCOPE] : []),
    ],
    state: [
      fixed
        ? '已经翻定，永久有效。'
        : '还没有翻定：两面选一面，选定之前都不生效。',
    ],
  };
}

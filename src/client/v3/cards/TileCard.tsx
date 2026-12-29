import { Help } from '#src/client/help/Help';
import { CardFrame } from '#src/client/v3/cards/CardFrame';
import { TILE_ART } from '#src/client/v3/cards/tileArt';
import {
  faceOf,
  fixedSideOf,
  sideAbout,
} from '#src/client/v3/cards/tileAbout';
import { classes } from '#src/client/v3/labels';
import type { SideId, TileSpec } from '#src/v3/types';

/** One side of a philosophy tile as a card: dark for the front, parchment for the back. */
export function TileCard({
  id,
  fixed = false,
  player,
}: {
  id: SideId;
  /** Whether its tile was fixed to this side. */
  fixed?: boolean;
  /** Whose tile it is, for the popup. */
  player: string;
}) {
  const { tile, side, other, look } = faceOf(id);
  return (
    <CardFrame
      className={classes('tile-card', look, fixed && 'fixed')}
      cardId={id}
      name={side.name}
      still
      band={<div className='card-band'>投资理念 · {tile.name}</div>}
    >
      <div className='card-name'>
        <Help topic='philosophy' about={sideAbout(id, fixed, player)}>
          <strong>{side.name}</strong>
        </Help>
        <span className='tile-english'>{side.english}</span>
      </div>
      <div
        className='tile-art'
        style={{ backgroundImage: `url("${TILE_ART[id]}")` }}
      />
      <div className='tile-gain'>
        <div className='tile-label'>加成</div>
        <div className='tile-text'>{side.gain}</div>
      </div>
      <div className='tile-cost'>
        <div className='tile-label'>放弃</div>
        <div className='tile-text'>{side.cost}</div>
      </div>
      {fixed ? (
        <div className='tile-badge'>✓ 已翻定</div>
      ) : (
        <div className='card-foot'>另一面：{other.name}</div>
      )}
    </CardFrame>
  );
}

/** A tile: both its sides to choose between, or once it is fixed only the chosen one. */
export function TileRow({
  tile,
  fixed,
  player,
}: {
  tile: TileSpec;
  /** The sides this player has fixed. */
  fixed: SideId[];
  player: string;
}) {
  const [first, second] = tile.sides;
  const chosen = fixedSideOf(tile, fixed);
  return (
    <div className='tile-row'>
      <div className='tile-head'>
        <b>{tile.name}</b>
        <small>{chosen ? '已翻定' : '还没翻定'}</small>
      </div>
      <div className='tile-pair'>
        {chosen ? (
          <TileCard id={chosen} fixed player={player} />
        ) : (
          <>
            <TileCard id={first.id} player={player} />
            <span className='tile-or'>或</span>
            <TileCard id={second.id} player={player} />
          </>
        )}
      </div>
    </div>
  );
}

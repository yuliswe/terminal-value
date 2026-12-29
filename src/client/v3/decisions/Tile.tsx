import { HelpMark } from '#src/client/help/Help';
import type { DecisionProps } from '#src/client/v3/decisions/form';
import { type OptionOf, optionsOf } from '#src/client/v3/options';
import { TILES } from '#src/v3/data/tiles';
import type { TileSpec } from '#src/v3/types';

type SideProps = Pick<DecisionProps<'tile'>, 'ask'> & {
  tile: TileSpec;
  option: OptionOf<'tile'>;
};

function SideButton({ tile, option, ask }: SideProps) {
  const side = tile.sides.find(candidate => candidate.id === option.side);
  if (!side) return null;
  return (
    <button
      className='side'
      onClick={() =>
        ask(option, `${tile.name}：${side.name}`, '翻定之后永久有效，另一面永久放弃')
      }
    >
      <strong>
        {side.name} <span className='muted small-text'>{side.english}</span>
      </strong>
      <span>
        <b>加成：</b>
        {side.gain}
      </span>
      <span>
        <b>放弃：</b>
        {side.cost}
      </span>
    </button>
  );
}

/** Step 9 in years 1, 3 and 5: commit one of the tiles dealt at setup to one side. */
export function Tile({ game, ask }: DecisionProps<'tile'>) {
  const options = optionsOf(game, 'tile');
  const open = TILES.filter(tile => options.some(o => o.tile === tile.id));
  return (
    <div className='form'>
      <h4>
        翻定一块理念板块，选一面 <HelpMark topic='philosophy' />
      </h4>
      <div className='tiles'>
        {open.map(tile => (
          <div className='tile' key={tile.id}>
            <div className='tile-name'>{tile.name}</div>
            {options
              .filter(option => option.tile === tile.id)
              .map(option => (
                <SideButton
                  key={option.side}
                  tile={tile}
                  option={option}
                  ask={ask}
                />
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}

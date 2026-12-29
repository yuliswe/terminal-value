import { ResourceTag } from '#src/client/ResourceTag';
import { ELEMENT_NAME } from '#src/v3/data/names';
import type { Element } from '#src/v3/types';

const ELEMENTS = Object.keys(ELEMENT_NAME) as Element[];

/** Every resource tag in its three looks, and the look of a skill that does not work. */
export function ResourceLegend() {
  return (
    <div className='legend'>
      <div className='legend-row legend-head'>
        <span>它提供的（色带里）</span>
        <span>还缺的（名字旁）</span>
        <span>已配套的（名字旁）</span>
      </div>
      {ELEMENTS.map(element => (
        <div className='legend-row' key={element}>
          <ResourceTag element={element} look='give' />
          <ResourceTag element={element} look='missing' />
          <ResourceTag element={element} look='met' />
        </div>
      ))}
      <div className='legend-skill'>
        <span className='card-skill off'>技能</span>
        <span>红色斜纹：需要没有配齐，这个技能现在不生效。</span>
      </div>
    </div>
  );
}

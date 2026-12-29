import { RESOURCE_COLORS } from '#src/client/resources';
import { ELEMENT_NAME } from '#src/v3/data/names';
import type { Element } from '#src/v3/types';

/** What a tag says about its resource by its outline and fill. */
export type TagLook = 'give' | 'missing' | 'met';

function styleOf(element: Element, look: TagLook): Record<string, string> {
  const { color, tint } = RESOURCE_COLORS[element];
  if (look === 'give') return { background: color };
  if (look === 'met') return { background: tint, borderColor: color };
  return { borderColor: color, color };
}

export function ResourceTag({
  element,
  look,
}: {
  element: Element;
  look: TagLook;
}) {
  return (
    <span className={`resource ${look}`} style={styleOf(element, look)}>
      {ELEMENT_NAME[element]}
    </span>
  );
}

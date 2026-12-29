import { ACTIONS } from '#src/client/help/text/actions';
import { CARDS } from '#src/client/help/text/cards';
import { FLOW } from '#src/client/help/text/flow';
import { MARKERS } from '#src/client/help/text/markers';
import { TABLE } from '#src/client/help/text/table';
import type { HelpTopic, HelpTopicId } from '#src/client/help/types';

export type { HelpTopicId } from '#src/client/help/types';

export const HELP: Record<HelpTopicId, HelpTopic> = {
  ...FLOW,
  ...ACTIONS,
  ...CARDS,
  ...MARKERS,
  ...TABLE,
};

function idsOf(topics: object): HelpTopicId[] {
  return Object.keys(topics) as HelpTopicId[];
}

/** The order and grouping of the rules index. */
export const HELP_GROUPS: { title: string; topics: HelpTopicId[] }[] = [
  { title: '流程与算分', topics: idsOf(FLOW) },
  { title: '五个行动', topics: idsOf(ACTIONS) },
  { title: '牌面', topics: idsOf(CARDS) },
  { title: '公司上的标记', topics: idsOf(MARKERS) },
  { title: '牌桌与玩家', topics: idsOf(TABLE) },
];

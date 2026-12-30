import type { About } from '#src/client/help/about';
import { MILESTONES, REWARDS } from '#src/v3/data/milestones';
import { P } from '#src/v3/data/params';
import { milestoneMet } from '#src/v3/rules';
import type { MilestoneId, MilestoneSpec, RewardId, RewardSpec } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

const REWARD_ABOUT: Record<RewardId, string> = {
  premium:
    '做「收购」时可以不从手牌买，直接买公开市场上的公司，价格按价格条高读一格。买下直接放到面前，「收购时」效果照常触发。别人可以加价抢。',
  rotation: `做「退出」卖出或清算一家公司后，可以立刻收购一家，不占「收购」行动，多付 ${P.ROTATE_CASH} 现金。有它之后，立即收购还可以买龙头。`,
  combo: `做「经营」时打驱动牌不限张数。超出原来上限的每一张多付 ${P.COMBO_CASH} 现金。`,
};

export function milestoneOf(id: MilestoneId): MilestoneSpec {
  const spec = MILESTONES.find(each => each.id === id);
  if (!spec) throw new Error(`No milestone ${id}`);
  return spec;
}

/** What meeting the milestone unlocks. */
export function rewardOf(id: MilestoneId): RewardSpec {
  const { reward } = milestoneOf(id);
  const spec = REWARDS.find(each => each.id === reward);
  if (!spec) throw new Error(`No reward ${reward}`);
  return spec;
}

/** What the popup of a milestone says, and that of the reward a player has from it. */
export function milestoneAbout(game: GameView, id: MilestoneId): About {
  const reward = rewardOf(id);
  const { you } = game;
  const waiting =
    you !== null &&
    !game.players[you].milestones.includes(id) &&
    !milestoneMet(game, you, id);
  return {
    title: reward.name,
    kind: `里程碑 · ${milestoneOf(id).name}`,
    explain: [
      `做到条件就解锁「${reward.name}」，之后一直有效。每个人都可以各自达成，不分先后。在自己的回合结束时检查。`,
      REWARD_ABOUT[reward.id],
    ],
    state: waiting ? ['你现在还不满足条件。'] : undefined,
  };
}

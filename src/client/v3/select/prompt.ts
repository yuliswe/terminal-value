import { SLOT_NAMES } from '#src/client/v3/labels';
import { isTableDecision, type Mode } from '#src/client/v3/select/mode';
import { cardName } from '#src/client/v3/select/playText';
import type { Selection } from '#src/client/v3/select/useSelection';
import { handLimit } from '#src/v3/settlement';
import { hasReward } from '#src/v3/rules';
import type { GameView } from '#src/v3/view';

export function modeName(game: GameView, mode: Mode): string {
  if (mode === 'orders') return '外购';
  if (mode === 'opening') return SLOT_NAMES.research;
  if (isTableDecision(mode)) return '轮到你了';
  return game.turn?.freeAcquire ? '换仓' : SLOT_NAMES[mode];
}

function has(selection: Selection, kind: string): boolean {
  return selection.plays.some(({ action }) => action.kind === kind);
}

/** What the purchase an exit allows can be spent on, and what it costs on top. */
function afterExitStep(game: GameView): string {
  const me = game.players[game.you ?? 0];
  const fee = game.turn?.freeAcquireFee ?? 0;
  const extra = fee > 0 ? `。这次多付 ${fee}。` : '';
  if (!hasReward(me, 'rotation')) return `可以立刻从手牌收购一家，点要买的公司${extra}`;
  return hasReward(me, 'premium')
    ? `可以立刻收购一家，点手牌里的公司，或公开市场上的公司和龙头${extra}`
    : `可以立刻收购一家，点手牌里的公司或公开市场上的龙头${extra}`;
}

function buyStep(game: GameView): string {
  return hasReward(game.players[game.you ?? 0], 'premium')
    ? '点手牌里要买的公司，或公开市场上的公司和龙头'
    : '点手牌里要买的公司，或公开市场上的龙头';
}

function firstStep(game: GameView, mode: Mode, selection: Selection): string {
  const me = game.players[game.you ?? 0];
  switch (mode) {
    case 'research':
      return '点公开市场上要拿的公司牌或驱动牌';
    case 'opening':
      return '起手：点一张手牌扣出去，再选方向、行业和押多少';
    case 'acquire': {
      const buy =
        has(selection, 'acquire') || has(selection, 'buyDirect')
          ? [buyStep(game)]
          : [];
      const raid = has(selection, 'hostile')
        ? ['点「恶意收购」和别的玩家的一家公司']
        : [];
      return [...buy, ...raid].join('；或者');
    }
    case 'operate':
      return '点手牌里的驱动牌，或者点你的一家公司';
    case 'finance':
      return '点要发债、增发、还债或回购的公司';
    case 'exit':
      return game.turn?.freeAcquire
        ? afterExitStep(game)
        : '点要出售或清算的公司';
    case 'orders':
      return '点你缺要素的公司，再点别的玩家的供货公司。已有订单的可以取消';
    case 'discard': {
      const [decision] = game.pending;
      const count = decision?.kind === 'discard' ? decision.count : 0;
      return `手牌上限是 ${handLimit(me)} 张，点要弃掉的 ${count} 张`;
    }
    case 'pickMarket':
      return '捡漏：点公开市场里要拿的 1 张，别人不能竞购';
    case 'lender':
      return '授信：可以立即发债一次，不占行动。点一家公司';
    case 'default':
      return `违约：你还差 ${-me.cash} 现金，点要清算的公司，直到付清`;
    case 'spinout':
      return '技术转让：点你另一家公司，放 1 个效率标记';
  }
}

/** What to do once some cards are chosen but they do not make up a move yet. */
function nextStep(game: GameView, { chosen, open }: Selection): string {
  const elsewhere = game.players.some(
    (player, index) =>
      index !== game.you && player.holdings.some(({ cardId }) => open.has(cardId))
  );
  return `已选${chosen.map(cardName).join('、')}（${chosen.length} 张）。${
    elsewhere ? '切换到亮着的玩家，点他的公司' : '接着点亮着的牌'
  }`;
}

/** One line saying what to pick now. */
export function promptText(game: GameView, mode: Mode, selection: Selection): string {
  // The rows below show what is chosen, so the line stays as it is.
  if (mode === 'opening' || selection.chosen.length === 0) return firstStep(game, mode, selection);
  if (selection.complete.length === 0) return nextStep(game, selection);
  const discounts = [...selection.open].map(cardName).filter(name => name.startsWith('「'));
  const more = [...new Set(discounts)].join('、');
  return `已选${selection.chosen.map(cardName).join('、')}${more ? `，还可以加上${more}` : ''}`;
}


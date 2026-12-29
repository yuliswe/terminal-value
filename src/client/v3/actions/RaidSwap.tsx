import { useAskTwice } from '#src/client/v3/actions/useAskTwice';
import { type OnAction, optionsOf } from '#src/client/v3/options';
import type { GameView } from '#src/v3/view';

/** On a 恶意收购 card in hand: throw it away for a new driver card, at no action. */
export function RaidSwap({
  game,
  onAction,
}: {
  game: GameView;
  onAction: OnAction;
}) {
  const { send, question } = useAskTwice(game, onAction);
  const [swap] = optionsOf(game, 'discardRaid');
  if (!swap) return null;
  return (
    question ?? (
      <button
        className='small'
        onClick={() => send(swap, '弃掉「恶意收购」，抽 1 张驱动牌')}
      >
        弃掉，换 1 张驱动牌
      </button>
    )
  );
}

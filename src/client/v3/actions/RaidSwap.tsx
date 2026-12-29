import { useQuestion } from '#src/client/v3/actions/useQuestion';
import { type OnAction, optionsOf } from '#src/client/v3/options';
import { Modal } from '#src/client/Modal';
import type { GameView } from '#src/v3/view';

/** On a 恶意收购 card in hand: throw it away for a new driver card, at no action. */
export function RaidSwap({
  game,
  onAction,
}: {
  game: GameView;
  onAction: OnAction;
}) {
  const { send, question, cancel } = useQuestion(game, onAction);
  const [swap] = optionsOf(game, 'discardRaid');
  if (!swap) return <> · 可弃掉换 1 张</>;
  return (
    <>
      <button
        className='raid-swap'
        onClick={() => send(swap, '弃掉「恶意收购」，抽 1 张驱动牌')}
      >
        弃掉换 1 张
      </button>
      {question && (
        <Modal className='ask-modal' label='弃掉「恶意收购」' onClose={cancel}>
          <div className='modal-body'>{question}</div>
        </Modal>
      )}
    </>
  );
}

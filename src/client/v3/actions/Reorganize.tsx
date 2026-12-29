import { HelpMark } from '#src/client/help/Help';
import { type OnAction, optionsOf } from '#src/client/v3/options';
import { P } from '#src/v3/data/params';
import type { GameView } from '#src/v3/view';

/** Starts again without a company; only there while the rules allow it. */
export function ReorgButton({
  game,
  onOpen,
}: {
  game: GameView;
  onOpen: () => void;
}) {
  if (optionsOf(game, 'reorganize').length === 0) return null;
  return (
    <span className='reorg'>
      <button className='bar-button reorganize' onClick={onOpen}>
        破产重组
      </button>{' '}
      <HelpMark topic='reorg' />
    </span>
  );
}

/** It turns up and draws cards, so it is asked about once. */
export function ReorgQuestion({
  game,
  onAction,
  onClose,
}: {
  game: GameView;
  onAction: OnAction;
  onClose: () => void;
}) {
  const [option] = optionsOf(game, 'reorganize');
  if (!option) return null;
  return (
    <div className='notice confirm-draw'>
      <div>
        破产重组：弃掉全部手牌，现金补到 {P.REORG_CASH}，翻 {P.REORG_PICK} 张公司买 1
        张，抽 {P.REORG_DRAW} 张驱动牌，终局 −{P.REORG_PTS} 分。抽牌之后不能撤销。
      </div>
      <div className='row'>
        <button
          className='primary'
          onClick={() => {
            onClose();
            onAction(option);
          }}
        >
          破产重组
        </button>
        <button onClick={onClose}>取消</button>
      </div>
    </div>
  );
}

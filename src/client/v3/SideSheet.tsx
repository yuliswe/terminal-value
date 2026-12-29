import { type ReactNode, useState } from 'react';
import { useEscape } from '#src/client/Modal';
import { ScreenLayer } from '#src/client/screen/ScreenLayer';
import { useSwipeDown } from '#src/client/screen/useSwipeDown';
import { classes, PLAYER_COLORS } from '#src/client/v3/labels';
import { waitingText } from '#src/client/v3/waiting';
import type { GameView } from '#src/v3/view';

/** The round button in the corner of the screen: whose turn it is, and the way in. */
function SideButton({ game, onOpen }: { game: GameView; onOpen: () => void }) {
  const { awaited } = game;
  const yours = awaited !== null && awaited === game.you;
  const name = awaited === null ? '结束' : game.players[awaited].name;
  return (
    <button
      className={classes('side-button', yours && 'yours')}
      style={awaited === null ? undefined : { borderColor: PLAYER_COLORS[awaited] }}
      aria-label={`打开玩家和行情。${yours ? '轮到你了' : waitingText(game)}`}
      data-anchor='side'
      onClick={onOpen}
    >
      <svg viewBox='0 0 24 24' width='22' height='22' aria-hidden='true'>
        <path d='M4 7h16M4 12h16M4 17h16' />
      </svg>
      <span>{yours ? '你' : name.replace(/\s/g, '')}</span>
    </button>
  );
}

function Sheet({ onClose, children }: { onClose: () => void; children?: ReactNode }) {
  const sheet = useSwipeDown(onClose);
  useEscape(onClose);
  return (
    <div
      className='sheet-backdrop'
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div ref={sheet} className='side-sheet' role='dialog' aria-modal='true' aria-label='玩家和行情'>
        <div className='sheet-head'>
          <span className='sheet-handle' />
          <button className='small sheet-close' onClick={onClose}>
            关闭
          </button>
        </div>
        <div className='sheet-body'>{children}</div>
      </div>
    </div>
  );
}

/** On a narrow screen the side column waits behind a button and comes up as a sheet. */
export function SideSheet({
  game,
  children,
}: {
  game: GameView;
  /** The side column, given the way to close the sheet around it. */
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = (): void => setOpen(false);
  return (
    <>
      <ScreenLayer>
        <SideButton game={game} onOpen={() => setOpen(true)} />
      </ScreenLayer>
      {open && (
        <ScreenLayer>
          <Sheet onClose={close}>{children(close)}</Sheet>
        </ScreenLayer>
      )}
    </>
  );
}

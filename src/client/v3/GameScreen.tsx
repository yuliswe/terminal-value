import { useEffect, useLayoutEffect, useState } from 'react';
import {
  playMotion,
  rememberNumbers,
  resetMotion,
} from '#src/client/motion/flights';
import { useNarrow, useTablePage } from '#src/client/screen/narrow';
import { ActionSlot } from '#src/client/v3/ActionSlot';
import { Companies } from '#src/client/v3/board/Companies';
import { Hand } from '#src/client/v3/board/Hand';
import { Market } from '#src/client/v3/board/Market';
import { Milestones } from '#src/client/v3/board/Milestones';
import { MultipleTrack } from '#src/client/v3/board/MultipleTrack';
import { YearBox } from '#src/client/v3/board/YearBox';
import { classes } from '#src/client/v3/labels';
import { LogPanel } from '#src/client/v3/LogPanel';
import type { OnAction } from '#src/client/v3/options';
import { PlayerBlock } from '#src/client/v3/players/PlayerBlock';
import { seatOrder } from '#src/client/v3/players/seats';
import { ScoreTrack } from '#src/client/v3/score/ScoreTrack';
import type { TurnStart } from '#src/client/v3/score/turnStart';
import { callingPlayers } from '#src/client/v3/select/calling';
import { stageKey } from '#src/client/v3/select/mode';
import {
  pickingFrom,
  PickContext,
} from '#src/client/v3/select/PickContext';
import { useSelection } from '#src/client/v3/select/useSelection';
import { whyNot } from '#src/client/v3/select/whyNot';
import { SideSheet } from '#src/client/v3/SideSheet';
import type { RoomView } from '#src/shared/protocol';
import type { GameView } from '#src/v3/view';

type ViewProps = {
  game: GameView;
  /** The player whose table is shown. */
  viewed: number;
  onView: (playerIndex: number) => void;
};

function SideColumn({ game, viewed, onView }: ViewProps) {
  return (
    <aside className='side-column'>
      <MultipleTrack game={game} />
      <YearBox game={game} />
      <Milestones game={game} />
      <ScoreTrack game={game} />
      <div className='players'>
        {seatOrder(game).map(playerIndex => (
          <PlayerBlock
            key={playerIndex}
            game={game}
            playerIndex={playerIndex}
            viewed={playerIndex === viewed}
            onView={onView}
          />
        ))}
      </div>
      <LogPanel game={game} />
    </aside>
  );
}

/**
 * Whose table is shown. When cards have to be chosen it goes back to the viewer, whose
 * cards nearly every choice begins with.
 */
function useViewed(game: GameView, choosing: string | null) {
  const own = game.you ?? 0;
  const [viewed, setViewed] = useState(own);
  useEffect(() => {
    if (choosing) setViewed(own);
  }, [choosing, own]);
  return [viewed, setViewed] as const;
}

/**
 * What a tapped card that cannot be chosen had to say. It goes away by itself, when it is
 * tapped, and as soon as the choice it was about changes.
 */
function useRefusal(about: string) {
  const [said, setSaid] = useState<{ about: string; text: string } | null>(null);
  useEffect(() => {
    if (!said) return undefined;
    const timer = setTimeout(() => setSaid(null), 6000);
    return () => clearTimeout(timer);
  }, [said]);
  const refuse = (text: string | null): void =>
    setSaid(text === null ? null : { about, text });
  return [said?.about === about ? said.text : null, refuse] as const;
}

/** The game table. The side column stands beside it, or on a narrow screen in a sheet. */
export function GameScreen({
  room,
  game,
  turnStart,
  onAction,
  onReset,
}: {
  room: RoomView;
  game: GameView;
  turnStart: TurnStart | null;
  onAction: OnAction;
  onReset: () => void;
}) {
  const narrow = useNarrow();
  useTablePage(narrow);
  const selection = useSelection(game);
  const { mode, chosen, open, toggle } = selection;
  const [refusal, refuse] = useRefusal(`${mode}-${chosen.join()}-${stageKey(game)}`);
  const refusals = mode
    ? {
        whyNot: (cardId: string) => whyNot(game, mode, chosen, cardId),
        refuse: (cardId: string) => refuse(whyNot(game, mode, chosen, cardId)),
      }
    : {};
  const [viewed, setViewed] = useViewed(game, mode && `${mode}-${stageKey(game)}`);
  // After every new state is drawn, show where the cards went.
  useLayoutEffect(() => playMotion(game), [game]);
  // Another player's numbers are not changes.
  useLayoutEffect(rememberNumbers, [viewed]);
  useEffect(() => resetMotion, []);

  return (
    <div className={classes('game', narrow && 'narrow')}>
      {refusal && (
        <div className='toast why-not' role='status' onClick={() => refuse(null)}>
          {refusal}
        </div>
      )}
      <PickContext.Provider
        value={mode && pickingFrom(open, chosen, toggle, refusals)}
      >
        <main className='main-column'>
          <Market game={game} viewed={viewed} />
          <Companies
            game={game}
            viewed={viewed}
            calling={callingPlayers(game, viewed, open)}
            onView={setViewed}
          />
          <div className='slot'>
            <ActionSlot
              game={game}
              turnStart={turnStart}
              selection={selection}
              onAction={onAction}
              canReset={room.youId === room.hostId}
              onReset={onReset}
            />
          </div>
          {game.you !== null && viewed === game.you && (
            <Hand game={game} me={game.you} onAction={onAction} />
          )}
        </main>
      </PickContext.Provider>
      {narrow ? (
        <SideSheet game={game}>
          {close => (
            <SideColumn
              game={game}
              viewed={viewed}
              onView={playerIndex => {
                setViewed(playerIndex);
                close();
              }}
            />
          )}
        </SideSheet>
      ) : (
        <SideColumn game={game} viewed={viewed} onView={setViewed} />
      )}
    </div>
  );
}

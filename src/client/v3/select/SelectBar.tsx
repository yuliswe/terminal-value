import type { ReactNode } from 'react';
import { Help, HelpMark } from '#src/client/help/Help';
import type { HelpTopicId } from '#src/client/help/topics';
import { BackButtons } from '#src/client/v3/actions/BackButtons';
import { useQuestion } from '#src/client/v3/actions/useQuestion';
import type { OnAction } from '#src/client/v3/options';
import { Confirms, FinalWarning } from '#src/client/v3/select/Confirms';
import { leaveMode, waysBack } from '#src/client/v3/select/goBack';
import { cardless, completed } from '#src/client/v3/select/matching';
import {
  isTableDecision,
  type Mode,
  modeAllowed,
  unfinished,
} from '#src/client/v3/select/mode';
import { OpeningChips } from '#src/client/v3/select/OpeningChips';
import type { GamePlay } from '#src/client/v3/select/plays';
import { playText } from '#src/client/v3/select/playText';
import { modeName, promptText } from '#src/client/v3/select/prompt';
import type { Selection } from '#src/client/v3/select/useSelection';
import { SlotPanel } from '#src/client/v3/SlotPanel';
import type { GameView } from '#src/v3/view';

type BarProps = {
  game: GameView;
  me: number;
  mode: Mode;
  selection: Selection;
  onAction: OnAction;
};

const TOPICS: Record<Mode, HelpTopicId> = {
  research: 'research',
  opening: 'report',
  acquire: 'acquire',
  operate: 'operate',
  finance: 'finance',
  exit: 'exit',
  orders: 'order',
  discard: 'hand',
  pickMarket: 'acquireEffect',
  lender: 'debt',
  default: 'default',
  spinout: 'efficiency',
};

/** The rule behind a chosen move that has one of its own, apart from its action's. */
function MoveHelp({ selection }: Pick<BarProps, 'selection'>) {
  const kinds = completed(selection.plays, selection.chosen).map(
    ({ action }) => action.kind
  );
  return (
    <>
      {kinds.includes('buyback') && <HelpMark topic='buyback' />}
      {kinds.includes('buyDirect') && <HelpMark topic='directBuy' />}
    </>
  );
}

/** The confirm buttons, then the others, then the warning when the move is final. */
function Confirming({
  game,
  me,
  selection,
  onAction,
  children,
}: Omit<BarProps, 'mode'> & {
  /** The other buttons. */
  children?: ReactNode;
}) {
  const { plays, chosen, sent } = selection;
  return (
    <>
      <Confirms
        game={game}
        me={me}
        plays={plays}
        chosen={chosen}
        onPlay={({ action }) => {
          sent();
          onAction(action);
        }}
      />
      <MoveHelp selection={selection} />
      {children}
      <FinalWarning game={game} me={me} plays={plays} chosen={chosen} />
    </>
  );
}

/** Moves that need no card, such as drawing from the deck or passing. */
function PlainMoves({
  game,
  me,
  selection,
  onPlay,
}: Omit<BarProps, 'mode' | 'onAction'> & {
  onPlay: (play: GamePlay, text: string) => void;
}) {
  // Passing stands next to the confirm button only until something is chosen.
  const moves = cardless(selection.plays).filter(
    ({ action }) => action.kind !== 'pass' || selection.chosen.length === 0
  );
  return (
    <>
      {moves.map(play => {
        const text = playText({ game, me }, play);
        return (
          <button
            key={text}
            className={`bar-button plain-move ${play.action.kind}`}
            onClick={() => onPlay(play, text)}
          >
            {text}
          </button>
        );
      })}
    </>
  );
}

function Prompt({ game, mode, selection }: Pick<BarProps, 'game' | 'mode' | 'selection'>) {
  const stuck = selection.plays.every(({ cards }) => cards.length === 0);
  return (
    <span className='pick-prompt'>
      {stuck ? (
        <>
          现在没有牌可选。<Help topic={TOPICS[mode]}>看看它的条件</Help>
        </>
      ) : (
        promptText(game, mode, selection)
      )}{' '}
      <HelpMark topic={TOPICS[mode]} />
    </span>
  );
}

/** From 调研 on to opening a report, and back. */
function OpeningSwitch({ game, mode, selection }: Pick<BarProps, 'game' | 'mode' | 'selection'>) {
  if (mode === 'opening')
    return (
      <button className='bar-button' onClick={() => leaveMode(selection)}>
        返回
      </button>
    );
  return mode === 'research' && modeAllowed(game, 'opening') ? (
    <button
      className='bar-button plain-move to-opening'
      onClick={() => selection.enter('opening')}
    >
      起手发报告
    </button>
  ) : null;
}

function LeaveButton({ game, mode, selection }: Pick<BarProps, 'game' | 'mode' | 'selection'>) {
  if (isTableDecision(mode))
    return (
      <button className='bar-button leave' onClick={selection.leave}>
        先看牌桌
      </button>
    );
  return (
    <button className='bar-button leave' onClick={selection.leave}>
      {unfinished(game) === mode ? '完成' : '取消'}
    </button>
  );
}

function BarFrame({ name, children }: { name: string; children?: ReactNode }) {
  return (
    <div className='action-bar selecting'>
      <span className='bar-tag'>{name}</span>
      {children}
    </div>
  );
}

/** The slot while cards are being chosen on the table: what to pick, then what it does. */
export function SelectBar({ game, me, mode, selection, onAction }: BarProps) {
  const { send, question, cancel } = useQuestion(game, onAction);
  const { onStep, onRestart } = waysBack(game, selection, onAction);
  const tagged = isTableDecision(mode) ? 'your-turn' : '';
  return (
    <BarFrame name={modeName(game, mode)}>
      <span className={`bar-cash ${tagged}`}>
        现金 <b>{game.players[me].cash}</b>
      </span>
      <Prompt game={game} mode={mode} selection={selection} />
      {mode === 'opening' && <OpeningChips selection={selection} />}
      <div className='pick-actions'>
        <Confirming
          game={game}
          me={me}
          selection={selection}
          onAction={onAction}
        >
          <PlainMoves
            game={game}
            me={me}
            selection={selection}
            onPlay={(play, text) => send(play.action, text)}
          />
          <OpeningSwitch game={game} mode={mode} selection={selection} />
          <LeaveButton game={game} mode={mode} selection={selection} />
          <BackButtons
            onStep={question ? cancel : onStep}
            onRestart={onRestart}
          />
        </Confirming>
      </div>
      {/* One tap on a plain button would draw cards at once, so that is asked about. */}
      {question && <SlotPanel>{question}</SlotPanel>}
    </BarFrame>
  );
}

/** A decision about cards on the table, put aside to read the table first. */
export function PausedBar({
  game,
  me,
  mode,
  onResume,
  ways,
}: {
  game: GameView;
  me: number;
  mode: Mode;
  onResume: () => void;
  /** The move that led to this choice can be taken back from here too. */
  ways: ReturnType<typeof waysBack>;
}) {
  return (
    <BarFrame name={modeName(game, mode)}>
      <span className='bar-cash your-turn'>
        现金 <b>{game.players[me].cash}</b>
      </span>
      <button className='bar-button confirm resume' onClick={onResume}>
        继续选牌
      </button>
      <BackButtons {...ways} />
    </BarFrame>
  );
}

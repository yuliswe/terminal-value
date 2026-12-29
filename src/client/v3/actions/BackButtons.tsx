/** The two ways to go back. Each is greyed out while there is nothing for it to do. */
export function BackButtons({
  onStep,
  onRestart,
}: {
  /** One step: a card let go, a form left, or the last move taken back. */
  onStep?: () => void;
  /** Everything since the turn began, or since the last move that is final. */
  onRestart?: () => void;
}) {
  return (
    <>
      <button
        className='bar-button step-back'
        disabled={!onStep}
        onClick={onStep}
      >
        撤回上一步
      </button>
      <button
        className='bar-button restart'
        disabled={!onRestart}
        onClick={onRestart}
      >
        本回合重来
      </button>
    </>
  );
}

/** What one press of − or + changes the amount by. */
export const STEP = 5;

/**
 * The amount after one press. The amounts to choose from are the multiples of 5 between
 * the least and the most that are allowed, and those two ends themselves: a press goes to
 * the next multiple of 5 that way, or to the end when there is none before it. So after
 * + has stopped at all the cash in hand, say 183, − goes back to 180 and not to 178.
 */
export function stepped(
  amount: number,
  direction: -1 | 1,
  least: number,
  most: number
): number {
  const next =
    direction > 0
      ? (Math.floor(amount / STEP) + 1) * STEP
      : (Math.ceil(amount / STEP) - 1) * STEP;
  return Math.min(most, Math.max(least, next));
}

/** An amount of cash that is set with two buttons, never outside what is allowed. */
export function AmountStepper({
  label,
  amount,
  least,
  most,
  onChange,
}: {
  /** What the amount is, said before the buttons so they are read as changing it. */
  label: string;
  amount: number;
  least: number;
  most: number;
  onChange: (amount: number) => void;
}) {
  const button = (direction: -1 | 1) => {
    const next = stepped(amount, direction, least, most);
    return (
      <button
        className='step-button'
        disabled={next === amount}
        aria-label={direction > 0 ? '多出一些' : '少出一些'}
        onClick={() => onChange(next)}
      >
        {direction > 0 ? '+' : '−'}
      </button>
    );
  };
  return (
    <span className='stepper'>
      <span className='stepper-label'>{label}</span>
      {button(-1)}
      <b className='amount' aria-live='polite'>
        {amount}
      </b>
      {button(1)}
    </span>
  );
}

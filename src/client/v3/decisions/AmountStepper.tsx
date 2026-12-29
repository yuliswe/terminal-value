const LOWER = [-5, -1];
const HIGHER = [1, 5];

/** The steps that keep an amount within the range. */
export function stepsAllowed(
  amount: number,
  least: number,
  most: number
): number[] {
  return [...LOWER, ...HIGHER].filter(
    step => amount + step >= least && amount + step <= most
  );
}

/** An amount of cash that is set with buttons, never outside what is allowed. */
export function AmountStepper({
  amount,
  least,
  most,
  onChange,
}: {
  amount: number;
  least: number;
  most: number;
  onChange: (amount: number) => void;
}) {
  const allowed = stepsAllowed(amount, least, most);
  const button = (step: number) => (
    <button
      key={step}
      className='step-button'
      disabled={!allowed.includes(step)}
      aria-label={`${step > 0 ? '加' : '减'} ${Math.abs(step)}`}
      onClick={() => onChange(amount + step)}
    >
      {step > 0 ? `+${step}` : `−${-step}`}
    </button>
  );
  return (
    <span className='stepper'>
      {LOWER.map(button)}
      <b className='amount' aria-live='polite'>
        {amount}
      </b>
      {HIGHER.map(button)}
    </span>
  );
}

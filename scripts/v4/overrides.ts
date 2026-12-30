import { env } from 'node:process';
import { COMPANIES } from '#src/v3/data/companies';
import { P } from '#src/v3/data/params';

type Value = number | number[] | Record<string, number>;

function parsed(name: string, text: string): number {
  const value = Number(text);
  if (text.trim() === '' || !Number.isFinite(value))
    throw new Error(`${name}=${text} is not a number`);
  return value;
}

/** One number stands for every entry of a list or table, such as the score line of all counts. */
function filled(before: Value, value: number): Value {
  if (typeof before === 'number') return value;
  if (Array.isArray(before)) return before.map(() => value);
  return Object.fromEntries(Object.keys(before).map(key => [key, value]));
}

/**
 * What one variable of the environment changes: `NAME=5` a number or all of a list or table,
 * `NAME_T=5` a single entry of a table, `NAME=1,2,3` a list as a whole.
 */
function override(params: Record<string, Value>, name: string, text: string): boolean {
  if (name in params) {
    const parts = text.split(',').map(part => parsed(name, part));
    params[name] = parts.length > 1 ? parts : filled(params[name], parts[0]);
    return true;
  }
  const at = name.lastIndexOf('_');
  const [table, key] = [params[name.slice(0, at)], name.slice(at + 1)];
  if (typeof table !== 'object' || Array.isArray(table) || !(key in table)) return false;
  table[key] = parsed(name, text);
  return true;
}

/** The flagship cards carry their numbers with them, so they are written again. */
function reprintFlagships(): void {
  for (const card of COMPANIES.filter(({ flagship }) => flagship))
    Object.assign(card, {
      priceBase: P.FLAG_BASE[card.industry],
      cashFlow: P.FLAG_CASH,
      risk: P.FLAG_RISK,
      liquidation: P.FLAG_LIQ,
    });
}

/** Changes the parameters named in the environment for this run and says which. */
export function applyOverrides(): string[] {
  // The parameters are generated as constants; only this script writes to them.
  const params = P as unknown as Record<string, Value>;
  const changed = Object.entries(env)
    .filter(([name, text]) => text !== undefined && override(params, name, text))
    .map(([name, text]) => `${name}=${text}`);
  reprintFlagships();
  return changed;
}

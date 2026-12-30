import { P } from '#src/v3/data/params';
import type { ActionSlot, Industry } from '#src/v3/types';

export const INDUSTRY_CLASS: Record<Industry, string> = {
  T: 'ind-tech',
  H: 'ind-pharma',
  C: 'ind-consumer',
  I: 'ind-industrial',
  F: 'ind-finance',
  R: 'ind-resources',
};

export const SLOTS: ActionSlot[] = [
  'research',
  'acquire',
  'operate',
  'finance',
  'exit',
];

export const SLOT_NAMES: Record<ActionSlot, string> = {
  research: '调研',
  acquire: '收购',
  operate: '经营',
  finance: '融资',
  exit: '退出',
};

export const SKILL_KINDS = {
  hold: '持有时',
  active: '经营时',
  exit: '离场时',
  link: '联动',
} as const;

/** What a flagship shows where other companies show their stage. */
export const FLAGSHIP_LABEL = '龙头';

/** The six multiples an industry can stand at, lowest first. */
export const MULTIPLES = Array.from(
  { length: (P.MMAX - P.MMIN) / P.MSTEP + 1 },
  (_, cell) => P.MMIN + cell * P.MSTEP
);

/** One colour per seat, used for the score track tokens, name dots and order markers. */
export const PLAYER_COLORS = ['#c8384b', '#0b7a8c', '#a85f00', '#6a4c93'];

/** A number with a real minus sign. */
export function plain(value: number): string {
  return `${value}`.replace('-', '−');
}

export function signed(value: number): string {
  return value > 0 ? `+${value}` : plain(value);
}

export function classes(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}

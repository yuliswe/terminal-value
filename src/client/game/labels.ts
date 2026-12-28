import type { Industry, PhilosophySide, PhilosophyTile } from '#src/game/types';

export const INDUSTRY_CLASS: Record<Industry, string> = {
  tech: 'ind-tech',
  consumer: 'ind-consumer',
  finance: 'ind-finance',
  resources: 'ind-resources',
};

export const SIDE_NAMES: Record<PhilosophySide, string> = {
  leverage: '杠杆派',
  equity: '股权派',
  growth: '成长派',
  value: '价值派',
  intrinsic: '内在价值派',
  market: '市场定价派',
};

export const TILE_NAMES: Record<PhilosophyTile, string> = {
  financing: '融资之道',
  picking: '选股之道',
  valuation: '估值之道',
};

export function signed(value: number): string {
  return value > 0 ? `+${value}` : `${value}`.replace('-', '−');
}

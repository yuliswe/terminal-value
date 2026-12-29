import type { Element } from '#src/v3/types';

/** One colour for each resource, wherever its tag stands, and a pale tint of it. */
export const RESOURCE_COLORS: Record<Element, { color: string; tint: string }> =
  {
    ore: { color: '#7c4a1e', tint: '#f1e4d8' },
    energy: { color: '#c62828', tint: '#fbe3e3' },
    parts: { color: '#2e7d32', tint: '#e0f1e1' },
    equip: { color: '#475569', tint: '#e5e9ef' },
    compute: { color: '#6d28d9', tint: '#ece3fb' },
    data: { color: '#1d4ed8', tint: '#e0e8fc' },
    capital: { color: '#9a6700', tint: '#f7ecd0' },
    cover: { color: '#0f766e', tint: '#dbf1ee' },
    rnd: { color: '#be185d', tint: '#fbe1ec' },
  };

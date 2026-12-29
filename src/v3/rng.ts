/** Small seeded generator (mulberry32). The state is a plain number so it serializes. */
export function nextRandom(seed: number): { value: number; seed: number } {
  const next = (seed + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: next };
}

export function shuffled<T>(
  items: readonly T[],
  seed: number
): { items: T[]; seed: number } {
  const result = [...items];
  let current = seed;
  for (let i = result.length - 1; i > 0; i--) {
    const roll = nextRandom(current);
    current = roll.seed;
    const j = Math.floor(roll.value * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return { items: result, seed: current };
}

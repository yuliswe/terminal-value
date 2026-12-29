import { createContext, useContext } from 'react';

/** How a card looks while cards are being chosen. */
export type PickLook = 'dim' | 'open' | 'chosen';

export type Picking = {
  lookOf: (cardId: string) => PickLook;
  toggle: (cardId: string) => void;
};

/** Null while the cards are only there to be read. */
export const PickContext = createContext<Picking | null>(null);

export function usePicking(): Picking | null {
  return useContext(PickContext);
}

export function pickingFrom(
  open: Set<string>,
  chosen: string[],
  toggle: (cardId: string) => void
): Picking {
  return {
    lookOf: cardId => {
      if (chosen.includes(cardId)) return 'chosen';
      return open.has(cardId) ? 'open' : 'dim';
    },
    toggle,
  };
}

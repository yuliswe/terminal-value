/**
 * Sentences the table has a place for but nobody has written yet. While one is empty its
 * place shows nothing. They are filled in here by the designer, never made up in the code.
 */
export const UNWRITTEN = {
  /** Popup of the deck counts: how many flagships are left in their pile. `{数}` is the count. */
  flagshipPile: '龙头牌叠还有 {数} 张。桌上的龙头被买走后从这里补，补完就留空位。',
  /** Popup of a dilution marker: what buying one back costs now. `{数}` is the price. */
  buybackPriceNow: '现在在「融资」里回购它上面的 1 个标记，要付 {数} 现金。',
};

/** The sentence with its number put in, or nothing while it is not written. */
export function written(key: keyof typeof UNWRITTEN, value: number): string[] {
  const text = UNWRITTEN[key];
  return text ? [text.replace('{数}', `${value}`)] : [];
}

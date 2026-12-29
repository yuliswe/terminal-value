/** What the illustrations on driver cards and philosophy tiles have in common. */

export const BLUR = "<filter id='b3' x='-20%' y='-50%' width='140%' height='200%'><feGaussianBlur stdDeviation='3'/></filter><filter id='b2' x='-20%' y='-50%' width='140%' height='200%'><feGaussianBlur stdDeviation='1.6'/></filter><filter id='b1' x='-20%' y='-50%' width='140%' height='200%'><feGaussianBlur stdDeviation='0.7'/></filter><filter id='b0' x='-10%' y='-10%' width='120%' height='120%'><feGaussianBlur stdDeviation='0.35'/></filter><filter id='gr' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='1.3' numOctaves='2' seed='4'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0.55 0 0 0 -0.22'/></filter>";
export const GOLD = "<linearGradient id='ce' x1='0' y1='0' x2='1' y2='0'><stop offset='0' stop-color='#a8730f'/><stop offset='0.45' stop-color='#f8d970'/><stop offset='1' stop-color='#9c6a0b'/></linearGradient><linearGradient id='ct' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#fff0a8'/><stop offset='1' stop-color='#dfa520'/></linearGradient>";
export const METAL = "<linearGradient id='m' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#f6f9fb'/><stop offset='0.25' stop-color='#8d99a8'/><stop offset='0.45' stop-color='#e9eef3'/><stop offset='0.72' stop-color='#56616f'/><stop offset='1' stop-color='#c5ced8'/></linearGradient>";
export const GRAIN = "<rect width='170' height='46' filter='url(#gr)' opacity='0.28'/>";

const OPEN =
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 170 46' preserveAspectRatio='xMidYMid slice'>";

/** As an image of its own, so the ids inside one drawing never meet those of another. */
export function imageOf(drawing: string): string {
  return `data:image/svg+xml,${encodeURIComponent(`${OPEN}${drawing}</svg>`)}`;
}

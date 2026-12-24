import type { Palette } from "@/contract";
import { contrastRatio, isDarkColour, mix, normalizeHex, type Hex } from "./color";

export const TEXT_CONTRAST = 4.5;
// Muted text is mixed down to the faintest tone that passes. Aiming above the limit leaves room for a fade or a rounding.
export const MUTED_CONTRAST = 5;
export const CONTROL_CONTRAST = 3;

const WHITE = "#FFFFFF";
const NEAR_BLACK = "#111111";
const STEP = 0.01;
// Share of the text colour in decorative lines. They carry no information, so no contrast minimum applies.
const DIVIDER_SHARE = 0.16;

export interface DerivedColours {
  readonly background: Hex;
  readonly surface: Hex;
  readonly text: Hex;
  readonly textMuted: Hex;
  // Outline of controls, at least 3:1.
  readonly border: Hex;
  // Decorative line for cards and separators.
  readonly divider: Hex;
  readonly primary: Hex;
  readonly onPrimary: Hex;
  readonly primaryText: Hex;
  readonly focus: Hex;
}

type Pass = (colour: string) => boolean;

// Surfaces sit slightly above the background: a small lift on dark palettes, a half step toward white on light ones.
function surfaceOf(background: string): Hex {
  return mix(background, WHITE, isDarkColour(background) ? 0.07 : 0.5);
}

// Returns the colour mixed toward `target` by the largest share that still passes.
// Contrast falls monotonically as the share grows, so this is the most subtle passing colour.
function mostSubtle(colour: string, target: string, passes: Pass): Hex {
  let best: Hex = normalizeHex(colour);
  for (let t = 0; t <= 1 + STEP / 2; t += STEP) {
    const candidate = mix(colour, target, Math.min(1, t));
    if (passes(candidate)) best = candidate;
  }
  return best;
}

// Returns the colour mixed toward `target` by the smallest share that passes, so the palette colour is kept whenever it already works.
function leastChange(colour: string, target: string, passes: Pass): Hex {
  for (let t = 0; t <= 1 + STEP / 2; t += STEP) {
    const candidate = mix(colour, target, Math.min(1, t));
    if (passes(candidate)) return candidate;
  }
  return normalizeHex(target);
}

// The most readable of the palette text, the background, a near-black and white on the primary colour.
function onPrimaryOf(primary: string, text: string, background: string): Hex {
  const candidates: readonly string[] = [text, background, NEAR_BLACK, WHITE];
  let best = candidates[0] ?? WHITE;
  for (const candidate of candidates) {
    if (contrastRatio(candidate, primary) > contrastRatio(best, primary)) best = candidate;
  }
  return normalizeHex(best);
}

export function deriveColours(palette: Pick<Palette, "background" | "text" | "primary">): DerivedColours {
  const { background, text, primary } = palette;
  const surface = surfaceOf(background);
  const onBoth = (minimum: number) => (colour: string) =>
    contrastRatio(colour, background) >= minimum && contrastRatio(colour, surface) >= minimum;

  return {
    background: normalizeHex(background),
    surface,
    text: normalizeHex(text),
    textMuted: mostSubtle(text, background, onBoth(MUTED_CONTRAST)),
    border: mostSubtle(text, background, onBoth(CONTROL_CONTRAST)),
    divider: mix(background, text, DIVIDER_SHARE),
    primary: normalizeHex(primary),
    onPrimary: onPrimaryOf(primary, text, background),
    primaryText: leastChange(primary, text, onBoth(TEXT_CONTRAST)),
    focus: leastChange(primary, text, onBoth(CONTROL_CONTRAST)),
  };
}

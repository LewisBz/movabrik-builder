// Pure colour helpers. Colours are #RRGGBB strings so that derived values can be measured in tests.

export type Hex = `#${string}`;
export type Rgb = readonly [number, number, number];

const HEX_PATTERN = /^#[0-9A-F]{6}$/i;

export function parseHex(hex: string): Rgb {
  if (!HEX_PATTERN.test(hex)) throw new Error(`Expected a #RRGGBB colour, got "${hex}"`);
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function channelToHex(value: number): string {
  return Math.round(Math.min(255, Math.max(0, value)))
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();
}

export function toHex([r, g, b]: Rgb): Hex {
  return `#${channelToHex(r)}${channelToHex(g)}${channelToHex(b)}`;
}

// WCAG relative luminance of an sRGB colour.
export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

// WCAG contrast ratio between two colours, from 1 to 21.
export function contrastRatio(a: string, b: string): number {
  const luminances = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return ((luminances[0] ?? 0) + 0.05) / ((luminances[1] ?? 0) + 0.05);
}

function mixChannel(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

// Linear mix in sRGB: t = 0 returns `from`, t = 1 returns `to`.
export function mix(from: string, to: string, t: number): Hex {
  const [r1, g1, b1] = parseHex(from);
  const [r2, g2, b2] = parseHex(to);
  return toHex([mixChannel(r1, r2, t), mixChannel(g1, g2, t), mixChannel(b1, b2, t)]);
}

// Backgrounds below the 18 percent grey point of relative luminance get a dark colour scheme.
export function isDarkColour(hex: string): boolean {
  return relativeLuminance(hex) < 0.18;
}

// Upper-case #RRGGBB form of a colour, so every derived value has one canonical spelling.
export function normalizeHex(hex: string): Hex {
  return toHex(parseHex(hex));
}

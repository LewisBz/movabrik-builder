import type { GlyphWidths } from "./glyph-widths";

const FIRST_CHARACTER = 32;
// What the fonts of the catalogue do not have (other alphabets, emoji) comes from a font of the device.
const UNKNOWN_WIDTH = 130;
const ACCENTS = /\p{Mark}/gu;

// Width of the widest word of a text, as a multiple of the font size. The size of a layer is limited with it, so that no
// word is ever cut, and nothing has to be measured in the browser.
export function longestWord(text: string, glyphs: GlyphWidths): number {
  const words = text.normalize("NFD").replace(ACCENTS, "").split(/\s+|(?<=-)/u);
  return Math.max(0, ...words.map((word) => widthOf(word, glyphs)));
}

function widthOf(word: string, glyphs: GlyphWidths): number {
  let width = 0;
  for (const character of word) width += glyphs[(character.codePointAt(0) ?? 0) - FIRST_CHARACTER] ?? UNKNOWN_WIDTH;
  return width / 100;
}

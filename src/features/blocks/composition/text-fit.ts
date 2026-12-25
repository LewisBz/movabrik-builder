import type { GlyphWidths } from "./glyph-widths";

const FIRST_CHARACTER = 32;
// What the fonts of the catalogue do not have (other alphabets, emoji) comes from a font of the device.
const UNKNOWN_WIDTH = 130;
const ACCENTS = /\p{Mark}/gu;

export interface LongestWord {
  // Of the widest word, as a multiple of the font size.
  readonly width: number;
  // Of the word with more of them. Some browsers draw each letter on whole pixels, which can add one to its width.
  readonly letters: number;
}

// The size of a layer is limited with it, so that no word is ever cut, and nothing has to be measured in the browser.
export function longestWord(text: string, glyphs: GlyphWidths): LongestWord {
  const words = text.normalize("NFD").replace(ACCENTS, "").split(/\s+|(?<=-)/u);
  return {
    width: Math.max(0, ...words.map((word) => widthOf(word, glyphs))),
    letters: Math.max(0, ...words.map((word) => [...word].length)),
  };
}

// How many lines a text takes in a width given as a multiple of the font size. It fills the lines like the browser does.
export function countLines(text: string, glyphs: GlyphWidths, width: number): number {
  const space = widthOf(" ", glyphs);
  let lines = 0;
  for (const paragraph of text.normalize("NFD").replace(ACCENTS, "").split("\n")) {
    lines += 1;
    let used = 0;
    for (const word of paragraph.split(/ +/u)) {
      const needed = widthOf(word, glyphs);
      if (used > 0 && used + space + needed <= width) {
        used += space + needed;
        continue;
      }
      if (used > 0) lines += 1;
      const cuts = Math.max(0, Math.ceil(needed / width) - 1);
      lines += cuts;
      used = needed - cuts * width;
    }
  }
  return lines;
}

function widthOf(word: string, glyphs: GlyphWidths): number {
  let width = 0;
  for (const character of word) width += glyphs[(character.codePointAt(0) ?? 0) - FIRST_CHARACTER] ?? UNKNOWN_WIDTH;
  return width / 100;
}

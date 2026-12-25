import { describe, expect, it } from "vitest";
import { crossedTexts, type Words } from "./crossed-texts";

const words = (id: string, ...lines: [left: number, top: number, width: number, height: number][]): Words => ({
  id,
  lines: lines.map(([left, top, width, height]) => ({ left, top, width, height })),
});
const pairs = (all: readonly Words[]) => Object.fromEntries(crossedTexts(all));

describe("texts that are on top of each other", () => {
  it("names the other text for both of them", () => {
    expect(pairs([words("title", [0, 0, 200, 40]), words("lead", [0, 20, 300, 20])])).toEqual({ title: "lead", lead: "title" });
  });

  it("looks at each line, not at the space around the words", () => {
    const title = words("title", [0, 0, 300, 40], [0, 40, 80, 40]);
    // Beside the short second line there is room for another text.
    expect(pairs([title, words("lead", [100, 50, 150, 20])])).toEqual({});
    expect(pairs([title, words("lead", [60, 50, 150, 20])])).toEqual({ title: "lead", lead: "title" });
  });

  it("counts letters that touch from above, and accepts two texts side by side or one below the other", () => {
    expect(pairs([words("title", [0, 0, 200, 40]), words("lead", [0, 41, 300, 20])])).toEqual({ title: "lead", lead: "title" });
    expect(pairs([words("title", [0, 0, 200, 40]), words("lead", [0, 42, 300, 20])])).toEqual({});
    expect(pairs([words("title", [0, 0, 200, 40]), words("lead", [200, 0, 300, 20])])).toEqual({});
  });

  it("does not compare a text with itself, or with one that is not drawn", () => {
    expect(pairs([words("title", [0, 0, 200, 40], [0, 30, 200, 40]), words("hidden")])).toEqual({});
  });
});

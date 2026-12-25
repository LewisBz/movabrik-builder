import { describe, expect, it } from "vitest";
import { createDefaultSnapshot, LANGUAGES, LIMITS, type Niche } from "@/contract";
import { suggestEdits } from "@/mocks/assistant";
import { detectLanguage, isDarkRequest, matchNiche, normalisePrompt } from "@/mocks/generation";
import { addToHistory, changeExamples, HISTORY_LIMIT, promptProblem, REQUEST_EXAMPLES } from "./prompt-rules";
import { applyStoreEdits } from "./store-edits";

describe("promptProblem", () => {
  it("accepts a request between the contract's limits, ignoring surrounding spaces", () => {
    expect(promptProblem("abc")).toBeNull();
    expect(promptProblem("   abc   ")).toBeNull();
    expect(promptProblem("a".repeat(LIMITS.prompt.max))).toBeNull();
  });

  it("asks for more text when the request is too short, spaces not counting", () => {
    expect(promptProblem("")).toBe("too-short");
    expect(promptProblem("  ab  ")).toBe("too-short");
  });

  it("refuses a request over the limit", () => {
    expect(promptProblem("a".repeat(LIMITS.prompt.max + 1))).toBe("too-long");
  });
});

describe("REQUEST_EXAMPLES", () => {
  it("offers four requests in each language, one of them the Spanish perfume request", () => {
    expect(REQUEST_EXAMPLES.en).toHaveLength(4);
    expect(REQUEST_EXAMPLES.es).toHaveLength(4);
    expect(REQUEST_EXAMPLES.es.map((example) => example.text)).toContain("quiero vender perfumes elegantes, estilo oscuro");
    for (const examples of Object.values(REQUEST_EXAMPLES)) {
      for (const example of examples) expect(promptProblem(example.text)).toBeNull();
    }
  });

  // The simulated assistant reads the words of a request: each example must lead to the store it names, in its language.
  it("leads the simulated assistant to the niche, the look and the language it names", () => {
    const leads: Readonly<Record<string, { readonly niche: Niche; readonly dark: boolean }>> = {
      "perfume-dark": { niche: "perfume", dark: true },
      "fashion-light": { niche: "fashion", dark: false },
      "home-light": { niche: "home", dark: false },
      "tech-dark": { niche: "tech", dark: true },
    };
    for (const language of ["en", "es"] as const) {
      for (const example of REQUEST_EXAMPLES[language]) {
        const normalised = normalisePrompt(example.text);
        const lead = leads[example.key];
        expect(lead, example.key).toBeDefined();
        expect(matchNiche(normalised), example.text).toBe(lead?.niche);
        expect(isDarkRequest(normalised), example.text).toBe(lead?.dark);
        expect(detectLanguage(normalised), example.text).toBe(language);
      }
    }
  });
});

describe("detectLanguage", () => {
  it.each([
    ["panadería artesanal en Cali, cálida y sencilla", "es"],
    ["Zapatos deportivos para niños", "es"],
    ["vendo velas", "es"],
    ["Handmade jewelry called Ember & Oak", "en"],
    ["I sell clothes, my store is La Casa de Luna", "en"],
    ["shoes", "en"],
  ])("reads %s as %s", (prompt, language) => {
    expect(detectLanguage(normalisePrompt(prompt))).toBe(language);
  });
});

describe("changeExamples", () => {
  it.each(LANGUAGES)("only suggests what changes the store, light or dark (%s)", (language) => {
    const light = createDefaultSnapshot("Casa Luna", language);
    for (const paletteId of ["ivory-ink", "midnight-gold"] as const) {
      const snapshot = { ...light, theme: { ...light.theme, paletteId } };
      for (const prompt of changeExamples(language, paletteId)) {
        const { edits } = suggestEdits({ prompt, language, snapshot });
        const result = applyStoreEdits(snapshot, edits, []);
        expect(result.ok && result.snapshot, prompt).not.toEqual(snapshot);
        expect(result.ok, prompt).toBe(true);
      }
    }
  });
});

describe("addToHistory", () => {
  it("puts the newest request first", () => {
    expect(addToHistory([], "perfumes")).toEqual(["perfumes"]);
    expect(addToHistory(["perfumes"], "ropa")).toEqual(["ropa", "perfumes"]);
  });

  it("moves a repeated request to the top instead of listing it twice", () => {
    expect(addToHistory(["ropa", "perfumes"], "  Perfumes  ")).toEqual(["Perfumes", "ropa"]);
  });

  it("keeps only the most recent requests", () => {
    let history: string[] = [];
    for (let index = 0; index < HISTORY_LIMIT + 2; index += 1) history = addToHistory(history, `request ${index}`);
    expect(history).toHaveLength(HISTORY_LIMIT);
    expect(history[0]).toBe(`request ${HISTORY_LIMIT + 1}`);
  });
});

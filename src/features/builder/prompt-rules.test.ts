import { describe, expect, it } from "vitest";
import { LIMITS } from "@/contract";
import { addToHistory, HISTORY_LIMIT, promptProblem, REQUEST_EXAMPLES } from "./prompt-rules";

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
  it("offers four requests, one of them the Spanish perfume request", () => {
    expect(REQUEST_EXAMPLES).toHaveLength(4);
    expect(REQUEST_EXAMPLES.map((example) => example.text)).toContain("quiero vender perfumes elegantes, estilo oscuro");
    for (const example of REQUEST_EXAMPLES) expect(promptProblem(example.text)).toBeNull();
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

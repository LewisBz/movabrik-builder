import { MockLanguageModelV4 } from "ai/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDefaultSnapshot } from "@/contract";
import { createModelAssistant } from "./model-assistant";

const request = {
  task: "change",
  prompt: "Haz el título más grande",
  language: "es",
  snapshot: createDefaultSnapshot("Casa Prueba", "es"),
  products: [],
  issues: [],
} as const;

const USAGE = {
  inputTokens: { total: 3200, noCache: 3200, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 90, text: 90, reasoning: undefined },
};

// A model that fills in the form with this.
const modelThatAnswers = (input: unknown) =>
  new MockLanguageModelV4({
    modelId: "test-model",
    doGenerate: async () => ({
      content: [{ type: "tool-call", toolCallId: "1", toolName: "propose_changes", input: JSON.stringify(input) }],
      finishReason: { unified: "tool-calls", raw: undefined },
      usage: USAGE,
      warnings: [],
    }),
  });

const signal = () => new AbortController().signal;

describe("createModelAssistant", () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
  afterEach(() => log.mockClear());

  it("gives the changes of the model in the words of the contract", async () => {
    const model = modelThatAnswers({ edits: [{ op: "setBanner", section: "hero", headline: "Hola" }], reply: "Listo." });
    expect(await createModelAssistant(model).propose(request, signal())).toEqual({
      edits: [{ op: "setBanner", section: "hero", props: { headline: "Hola" } }],
      reply: "Listo.",
    });
  });

  it("makes the model fill in the form, and nothing else", async () => {
    const model = modelThatAnswers({ edits: [], reply: "Nada." });
    await createModelAssistant(model).propose(request, signal());
    const [call] = model.doGenerateCalls;
    expect(call?.toolChoice).toEqual({ type: "tool", toolName: "propose_changes" });
    expect(call?.tools).toHaveLength(1);
    expect(call?.temperature).toBe(0);
    expect(call?.maxOutputTokens).toBeGreaterThan(0);
    // What people wrote is never part of the instructions.
    const [instructions, message] = call?.prompt ?? [];
    expect(instructions?.role).toBe("system");
    expect(JSON.stringify(instructions)).not.toContain(request.prompt);
    expect(JSON.stringify(message)).toContain(request.prompt);
  });

  it("gives nothing when the model does not fill in the form", async () => {
    const model = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [{ type: "text", text: "<h1>Hi</h1>" }],
        finishReason: { unified: "stop", raw: undefined },
        usage: USAGE,
        warnings: [],
      }),
    });
    expect(await createModelAssistant(model).propose(request, signal())).toBeUndefined();
  });

  it("passes on a failure of the model", async () => {
    const model = new MockLanguageModelV4({ doGenerate: async () => Promise.reject(new Error("no access")) });
    await expect(createModelAssistant(model).propose(request, signal())).rejects.toThrow("no access");
  });

  it("stops when the time is over", async () => {
    const model = new MockLanguageModelV4({
      doGenerate: ({ abortSignal }) => new Promise((_, reject) => abortSignal?.addEventListener("abort", () => reject(abortSignal.reason))),
    });
    await expect(createModelAssistant(model).propose(request, AbortSignal.timeout(20))).rejects.toThrow();
  });

  it("notes the tokens of each call, and never what was asked", async () => {
    await createModelAssistant(modelThatAnswers({ edits: [], reply: "Nada." })).propose(request, signal());
    expect(log).toHaveBeenCalledWith("assistant answered", expect.objectContaining({ model: "test-model", inputTokens: 3200, outputTokens: 90 }));
    expect(JSON.stringify(log.mock.calls)).not.toContain(request.prompt);
  });
});

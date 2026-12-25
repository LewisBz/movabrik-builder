import { describe, expect, it, vi } from "vitest";
import { createDefaultSnapshot, type StoreEdit } from "@/contract";
import { ok } from "@/server/shared/result";
import { proposeEdits, type EditAssistant, type EditRequest } from ".";

const request = { task: "change", prompt: "más grande", language: "es", snapshot: createDefaultSnapshot("Casa Prueba"), products: [] } as const;
const customize: StoreEdit = { op: "customizeSection", section: "hero" };
const fits = () => null;

// An assistant that gives these answers, one for each time it is asked.
function assistant(...answers: unknown[]) {
  const propose = vi.fn<EditAssistant["propose"]>();
  for (const answer of answers) propose.mockResolvedValueOnce(answer);
  return { costsMoney: false, propose };
}

const issuesOf = ({ propose }: ReturnType<typeof assistant>, attempt: number) => (propose.mock.calls[attempt]?.[0] as EditRequest).issues;

describe("proposeEdits", () => {
  it("gives the changes and what the assistant says about them", async () => {
    const answers = assistant({ reply: "Listo.", edits: [customize] });
    expect(await proposeEdits(answers, request, fits)).toEqual(ok({ reply: "Listo.", edits: [customize] }));
    expect(answers.propose).toHaveBeenCalledTimes(1);
    expect(issuesOf(answers, 0)).toEqual([]);
  });

  it("asks once more with what was wrong when the answer is not a list of changes", async () => {
    const answers = assistant({ reply: "Listo.", edits: [{ op: "setHtml", html: "<h1>" }] }, { reply: "Listo.", edits: [customize] });
    expect(await proposeEdits(answers, request, fits)).toEqual(ok({ reply: "Listo.", edits: [customize] }));
    expect(issuesOf(answers, 1)[0]?.path).toBe("edits.0.op");
  });

  it("asks once more with the reason when a change does not fit the store", async () => {
    const answers = assistant({ reply: "Listo.", edits: [customize, customize] }, { reply: "Listo.", edits: [customize] });
    const check = (edits: readonly StoreEdit[]) => (edits.length > 1 ? { path: "edits.1", message: "Ya no es un banner." } : null);
    expect(await proposeEdits(answers, request, check)).toEqual(ok({ reply: "Listo.", edits: [customize] }));
    expect(issuesOf(answers, 1)).toEqual([{ path: "edits.1", message: "Ya no es un banner." }]);
  });

  it("changes nothing after two bad answers, and passes on the reason that the owner can use", async () => {
    const check = () => ({ path: "edits.0", message: "Ya está en su tamaño más grande." });
    const refused = assistant({ reply: "Listo.", edits: [customize] }, { reply: "Listo.", edits: [customize] });
    expect(await proposeEdits(refused, request, check)).toEqual(ok({ reply: "Ya está en su tamaño más grande.", edits: [] }));
    const nonsense = assistant("<h1>Hi</h1>", null);
    expect(await proposeEdits(nonsense, request, fits)).toEqual(ok({ reply: null, edits: [] }));
    expect(nonsense.propose).toHaveBeenCalledTimes(2);
  });

  it("gives a new store another name only when the request has it", async () => {
    const named: StoreEdit = { op: "setHeader", section: "nav", props: { storeName: "Velas de Soya" } };
    const proposal = { reply: "Listo.", edits: [named, customize] };
    const build = { ...request, task: "build", prompt: "vendo velas de soya" } as const;
    expect(await proposeEdits(assistant(proposal), build, fits)).toEqual(ok({ reply: "Listo.", edits: [customize] }));
    // In a store that exists, the owner sees the change before it is made.
    expect(await proposeEdits(assistant(proposal), { ...build, task: "change" }, fits)).toEqual(ok(proposal));
  });

  it("says that the assistant is unavailable when it fails, without what the owner wrote in the log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const broken = { costsMoney: true, propose: vi.fn().mockRejectedValue(new Error("ThrottlingException")) };
    expect(await proposeEdits(broken, request, fits)).toEqual({ ok: false, error: { code: "AI_UNAVAILABLE" } });
    expect(broken.propose).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls)).toContain("ThrottlingException");
    expect(JSON.stringify(log.mock.calls)).not.toContain(request.prompt);
    log.mockRestore();
  });

  it("gives both attempts together one limit of time", async () => {
    const answers = assistant(null, { reply: "Listo.", edits: [customize] });
    await proposeEdits(answers, request, fits);
    const [first, second] = answers.propose.mock.calls.map(([, signal]) => signal);
    expect(first).toBeInstanceOf(AbortSignal);
    expect(second).toBe(first);
  });
});

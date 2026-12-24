import { describe, expect, it } from "vitest";
import { createDefaultSnapshot, type StoreSnapshot } from "@/contract";
import { createEditorState, draftStatus, draftMove, editorReducer, isDirty, snapshotKey, type EditorState } from "./editor-state";

const base: StoreSnapshot = createDefaultSnapshot("Casa Luna");
const next: StoreSnapshot = createDefaultSnapshot("Casa Luna Vintage");

function start(): EditorState {
  return createEditorState("rev-1", base);
}

describe("createEditorState", () => {
  it("starts clean and idle, with the revision as the base", () => {
    const state = start();
    expect(state.baseRevisionId).toBe("rev-1");
    expect(state.workingSnapshot).toBe(base);
    expect(state.savedSnapshot).toBe(base);
    expect(state.operation).toEqual({ kind: "idle" });
    expect(state.confirming).toBeNull();
    expect(state.outcome).toBeNull();
    expect(isDirty(state)).toBe(false);
  });
});

describe("dirty flag by comparison", () => {
  it("is dirty only when the working snapshot differs from the saved one", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next });
    expect(isDirty(edited)).toBe(true);
    const restored = editorReducer(edited, { type: "edited", snapshot: structuredClone(base) });
    expect(isDirty(restored)).toBe(false);
  });

  it("ignores the order of object keys, but not the order of sections", () => {
    const reordered = { ...base, theme: { ...base.theme } };
    expect(snapshotKey(reordered)).toBe(snapshotKey(base));
    const swapped = { ...base, sections: [base.sections[0]!, base.sections[2]!, base.sections[1]!, ...base.sections.slice(3)] };
    expect(snapshotKey(swapped)).not.toBe(snapshotKey(base));
  });

  it("saving makes the working snapshot the saved one and moves the base", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next });
    const saved = editorReducer(edited, { type: "saved", revisionId: "rev-2" });
    expect(saved.baseRevisionId).toBe("rev-2");
    expect(isDirty(saved)).toBe(false);
    expect(saved.savedSnapshot).toBe(next);
  });
});

describe("draftStatus", () => {
  it("reports a saved draft when nothing differs and nothing newer is published", () => {
    expect(draftStatus(start(), null)).toBe("saved");
    expect(draftStatus(start(), "rev-1")).toBe("saved");
  });

  it("reports unsaved changes first, even when the published version is older", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next });
    expect(draftStatus(edited, "rev-0")).toBe("unsaved");
  });

  it("reports a published version that is older than the draft", () => {
    expect(draftStatus(start(), "rev-0")).toBe("published-older");
  });
});

describe("builds", () => {
  it("starts a build when nothing is unsaved", () => {
    const state = editorReducer(start(), { type: "build-requested", prompt: "perfumes oscuros" });
    expect(state.operation).toEqual({ kind: "generating", prompt: "perfumes oscuros" });
    expect(state.confirming).toBeNull();
  });

  it("asks for confirmation before a build replaces unsaved changes", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next });
    const asked = editorReducer(edited, { type: "build-requested", prompt: "ropa de lino" });
    expect(asked.operation).toEqual({ kind: "idle" });
    expect(asked.confirming).toEqual({ prompt: "ropa de lino" });
  });

  it("starts the confirmed build with the kept request", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next });
    const asked = editorReducer(edited, { type: "build-requested", prompt: "ropa de lino" });
    const running = editorReducer(asked, { type: "build-confirmed" });
    expect(running.operation).toEqual({ kind: "generating", prompt: "ropa de lino" });
    expect(running.confirming).toBeNull();
  });

  it("drops the confirmation when the user keeps editing", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next });
    const asked = editorReducer(edited, { type: "build-requested", prompt: "x y z" });
    const kept = editorReducer(asked, { type: "build-cancelled" });
    expect(kept.confirming).toBeNull();
    expect(kept.workingSnapshot).toBe(next);
    expect(editorReducer(kept, { type: "build-cancelled" })).toBe(kept);
  });

  it("ignores a second request while one is running", () => {
    const running = editorReducer(start(), { type: "build-requested", prompt: "uno" });
    expect(editorReducer(running, { type: "build-requested", prompt: "dos" })).toBe(running);
    expect(editorReducer(running, { type: "build-confirmed" })).toBe(running);
  });

  it("replaces the store, moves the base and records the outcome on success", () => {
    const running = editorReducer(start(), { type: "build-requested", prompt: "perfumes" });
    const done = editorReducer(running, {
      type: "build-succeeded",
      prompt: "perfumes",
      revisionId: "rev-2",
      snapshot: next,
      summary: "Created · 5 sections",
      usedFallback: false,
    });
    expect(done.operation).toEqual({ kind: "idle" });
    expect(done.baseRevisionId).toBe("rev-2");
    expect(done.workingSnapshot).toBe(next);
    expect(done.savedSnapshot).toBe(next);
    expect(done.outcome).toEqual({ prompt: "perfumes", summary: "Created · 5 sections", usedFallback: false, sequence: 1 });
  });

  it("counts successive outcomes so a view can tell a new result apart", () => {
    let state = start();
    for (const prompt of ["a b c", "d e f"]) {
      state = editorReducer(state, { type: "build-requested", prompt });
      state = editorReducer(state, {
        type: "build-succeeded",
        prompt,
        revisionId: `rev-${prompt}`,
        snapshot: next,
        summary: "Edited 1 section",
        usedFallback: false,
      });
    }
    expect(state.outcome?.sequence).toBe(2);
    expect(state.outcome?.prompt).toBe("d e f");
  });

  it("keeps the previous store when a build fails, and remembers the request", () => {
    const running = editorReducer(start(), { type: "build-requested", prompt: "perfumes" });
    const failed = editorReducer(running, {
      type: "build-failed",
      prompt: "perfumes",
      failure: { kind: "gateway", error: { code: "AI_UNAVAILABLE" } },
      now: 1_000,
    });
    expect(failed.workingSnapshot).toBe(base);
    expect(failed.baseRevisionId).toBe("rev-1");
    expect(failed.operation).toEqual({
      kind: "failed",
      prompt: "perfumes",
      failure: { kind: "gateway", error: { code: "AI_UNAVAILABLE" } },
      retryUntil: null,
    });
    expect(failed.outcome).toBeNull();
  });

  it("turns a rate limit into a time to wait", () => {
    const failed = editorReducer(start(), {
      type: "build-failed",
      prompt: "perfumes",
      failure: { kind: "gateway", error: { code: "RATE_LIMITED", retryAfter: 90 } },
      now: 1_000,
    });
    expect(failed.operation.kind === "failed" && failed.operation.retryUntil).toBe(91_000);
  });

  it("moves the base when the server already took a revision that was not shown", () => {
    const running = editorReducer(start(), { type: "build-requested", prompt: "perfumes" });
    const rejected = editorReducer(running, {
      type: "build-failed",
      prompt: "perfumes",
      failure: { kind: "invalid-output" },
      now: 0,
      revisionId: "rev-9",
    });
    expect(rejected.baseRevisionId).toBe("rev-9");
    expect(rejected.workingSnapshot).toBe(base);
    expect(rejected.operation.kind).toBe("failed");
  });

  it("clears a failure only when asked to, and a new build replaces it", () => {
    const failed = editorReducer(start(), {
      type: "build-failed",
      prompt: "perfumes",
      failure: { kind: "gateway", error: { code: "NETWORK" } },
      now: 0,
    });
    expect(editorReducer(failed, { type: "failure-dismissed" }).operation).toEqual({ kind: "idle" });
    expect(editorReducer(start(), { type: "failure-dismissed" })).toEqual(start());
    const retried = editorReducer(failed, { type: "build-requested", prompt: "perfumes" });
    expect(retried.operation).toEqual({ kind: "generating", prompt: "perfumes" });
  });

  it("keeps an earlier outcome after a later failure", () => {
    let state = editorReducer(start(), { type: "build-requested", prompt: "a b c" });
    state = editorReducer(state, {
      type: "build-succeeded",
      prompt: "a b c",
      revisionId: "rev-2",
      snapshot: next,
      summary: "Created",
      usedFallback: true,
    });
    state = editorReducer(state, {
      type: "build-failed",
      prompt: "d e f",
      failure: { kind: "gateway", error: { code: "CONFLICT" } },
      now: 0,
    });
    expect(state.outcome?.usedFallback).toBe(true);
  });
});

describe("reset", () => {
  it("replaces the whole state with the latest revision", () => {
    const failed = editorReducer(start(), {
      type: "build-failed",
      prompt: "perfumes",
      failure: { kind: "gateway", error: { code: "CONFLICT" } },
      now: 0,
    });
    const reset = editorReducer(failed, { type: "reset", revisionId: "rev-7", snapshot: next });
    expect(reset).toEqual(createEditorState("rev-7", next));
  });
});

describe("draftMove", () => {
  const edited = () => editorReducer(start(), { type: "edited", snapshot: next });

  it("does nothing while the draft is the one the editor works on", () => {
    expect(draftMove(start(), start().baseRevisionId, null)).toBe("none");
  });

  it("follows when nothing is unsaved, and asks when something is", () => {
    expect(draftMove(start(), "rev-9", null)).toBe("follow");
    expect(draftMove(edited(), "rev-9", null)).toBe("ask");
  });

  it("stays quiet about a move the user chose to keep their changes over, and speaks of the next one", () => {
    expect(draftMove(edited(), "rev-9", "rev-9")).toBe("none");
    expect(draftMove(edited(), "rev-10", "rev-9")).toBe("ask");
  });

  it("waits while a request runs, and leaves a conflict to its own message", () => {
    const generating = editorReducer(start(), { type: "build-requested", prompt: "perfumes" });
    expect(draftMove(generating, "rev-9", null)).toBe("none");
    const conflicted = editorReducer(generating, {
      type: "build-failed",
      prompt: "perfumes",
      failure: { kind: "gateway", error: { code: "CONFLICT" } },
      now: 0,
    });
    expect(draftMove(conflicted, "rev-9", null)).toBe("none");
  });

  it("keeps the wait for the request limit when the newer draft is taken in", () => {
    const limited = editorReducer(start(), {
      type: "build-failed",
      prompt: "perfumes",
      failure: { kind: "gateway", error: { code: "RATE_LIMITED", retryAfter: 60 } },
      now: 0,
    });
    const reset = editorReducer(limited, { type: "reset", revisionId: "rev-9", snapshot: next });
    expect(reset.operation).toEqual(limited.operation);
    expect(reset.baseRevisionId).toBe("rev-9");
  });
});

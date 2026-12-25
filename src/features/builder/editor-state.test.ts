import { describe, expect, it } from "vitest";
import { createDefaultSnapshot, type StoreSnapshot } from "@/contract";
import { changedElsewhere, createEditorState, draftStatus, editorReducer, isDirty, snapshotKey, type EditorState } from "./editor-state";

const base: StoreSnapshot = createDefaultSnapshot("Casa Luna");
const next: StoreSnapshot = createDefaultSnapshot("Casa Luna Vintage");

const loaded = { revisionId: "rev-1", snapshot: base };

function start(): EditorState {
  return createEditorState(loaded);
}

describe("createEditorState", () => {
  it("starts clean and idle", () => {
    const state = start();
    expect(state.edit).toBeNull();
    expect(state.operation).toEqual({ kind: "idle" });
    expect(state.confirming).toBeNull();
    expect(state.outcome).toBeNull();
    expect(isDirty(state)).toBe(false);
  });
});

describe("dirty flag by comparison", () => {
  it("is dirty only when the working snapshot differs from the saved one", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next, saved: loaded });
    expect(edited.edit).toEqual({ baseRevisionId: "rev-1", snapshot: next });
    const restored = editorReducer(edited, { type: "edited", snapshot: structuredClone(base), saved: loaded });
    expect(isDirty(restored)).toBe(false);
  });

  it("ignores the order of object keys, but not the order of sections", () => {
    const reordered = { ...base, theme: { ...base.theme } };
    expect(snapshotKey(reordered)).toBe(snapshotKey(base));
    const swapped = { ...base, sections: [base.sections[0]!, base.sections[2]!, base.sections[1]!, ...base.sections.slice(3)] };
    expect(snapshotKey(swapped)).not.toBe(snapshotKey(base));
  });

  it("saving leaves nothing unsaved", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next, saved: loaded });
    expect(isDirty(editorReducer(edited, { type: "saved" }))).toBe(false);
  });
});

describe("draftStatus", () => {
  it("reports a saved draft when nothing differs and nothing else is published", () => {
    expect(draftStatus(start(), "rev-1", null)).toBe("saved");
    expect(draftStatus(start(), "rev-1", "rev-1")).toBe("saved");
  });

  it("reports unsaved changes first, even when another version is published", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next, saved: loaded });
    expect(draftStatus(edited, "rev-1", "rev-0")).toBe("unsaved");
  });

  it("reports unpublished changes when the published version is not the draft, older or newer", () => {
    expect(draftStatus(start(), "rev-1", "rev-0")).toBe("unpublished");
    expect(draftStatus(start(), "rev-1", "rev-2")).toBe("unpublished");
  });
});

describe("builds", () => {
  it("starts a build when nothing is unsaved", () => {
    const state = editorReducer(start(), { type: "build-requested", prompt: "perfumes oscuros" });
    expect(state.operation).toEqual({ kind: "generating", prompt: "perfumes oscuros" });
    expect(state.confirming).toBeNull();
  });

  it("asks for confirmation before a build replaces unsaved changes", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next, saved: loaded });
    const asked = editorReducer(edited, { type: "build-requested", prompt: "ropa de lino" });
    expect(asked.operation).toEqual({ kind: "idle" });
    expect(asked.confirming).toEqual({ kind: "build", prompt: "ropa de lino" });
  });

  it("starts the confirmed build with the kept request", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next, saved: loaded });
    const asked = editorReducer(edited, { type: "build-requested", prompt: "ropa de lino" });
    const running = editorReducer(asked, { type: "build-confirmed" });
    expect(running.operation).toEqual({ kind: "generating", prompt: "ropa de lino" });
    expect(running.confirming).toBeNull();
  });

  it("drops the confirmation when the user keeps editing", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next, saved: loaded });
    const asked = editorReducer(edited, { type: "build-requested", prompt: "x y z" });
    const kept = editorReducer(asked, { type: "confirm-cancelled" });
    expect(kept.confirming).toBeNull();
    expect(kept.edit?.snapshot).toBe(next);
    expect(editorReducer(kept, { type: "confirm-cancelled" })).toBe(kept);
  });

  it("ignores a second request while one is running", () => {
    const running = editorReducer(start(), { type: "build-requested", prompt: "uno" });
    expect(editorReducer(running, { type: "build-requested", prompt: "dos" })).toBe(running);
    expect(editorReducer(running, { type: "build-confirmed" })).toBe(running);
  });

  it("records the outcome and the version it made on success", () => {
    const running = editorReducer(start(), { type: "build-requested", prompt: "perfumes" });
    const done = editorReducer(running, {
      type: "build-succeeded",
      prompt: "perfumes",
      revisionId: "rev-2",
      summary: "Created · 5 sections",
      usedFallback: false,
    });
    expect(done.operation).toEqual({ kind: "idle" });
    expect(done.outcome).toEqual({ prompt: "perfumes", summary: "Created · 5 sections", usedFallback: false, sequence: 1, revisionId: "rev-2" });
  });

  it("counts successive outcomes so a view can tell a new result apart", () => {
    let state = start();
    for (const prompt of ["a b c", "d e f"]) {
      state = editorReducer(state, { type: "build-requested", prompt });
      state = editorReducer(state, {
        type: "build-succeeded",
        prompt,
        revisionId: `rev-${prompt}`,
        summary: "Edited 1 section",
        usedFallback: false,
      });
    }
    expect(state.outcome?.sequence).toBe(2);
    expect(state.outcome?.prompt).toBe("d e f");
  });

  it("remembers the request when a build fails", () => {
    const running = editorReducer(start(), { type: "build-requested", prompt: "perfumes" });
    const failed = editorReducer(running, {
      type: "build-failed",
      prompt: "perfumes",
      failure: { kind: "gateway", error: { code: "AI_UNAVAILABLE" } },
      now: 1_000,
    });
    expect(failed.operation).toEqual({
      kind: "failed",
      task: "build",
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

describe("a draft that moved elsewhere", () => {
  const edited = () => editorReducer(start(), { type: "edited", snapshot: next, saved: loaded });

  it("only asks when something is unsaved", () => {
    expect(changedElsewhere(start(), "rev-9", null)).toBe(false);
    expect(changedElsewhere(edited(), "rev-1", null)).toBe(false);
    expect(changedElsewhere(edited(), "rev-9", null)).toBe(true);
  });

  it("stays quiet about a move the user chose to keep their changes over, and speaks of the next one", () => {
    expect(changedElsewhere(edited(), "rev-9", "rev-9")).toBe(false);
    expect(changedElsewhere(edited(), "rev-10", "rev-9")).toBe(true);
  });

  it("waits while a request runs, and leaves a conflict to its own message", () => {
    const publishing = editorReducer(edited(), { type: "publish-started" });
    expect(changedElsewhere(publishing, "rev-9", null)).toBe(false);
    const conflicted = editorReducer(edited(), {
      type: "build-failed",
      prompt: "perfumes",
      failure: { kind: "gateway", error: { code: "CONFLICT" } },
      now: 0,
    });
    expect(changedElsewhere(conflicted, "rev-9", null)).toBe(false);
  });

  it("drops the changes and the conflict when the latest is loaded, but keeps the wait for the request limit", () => {
    const failed = (code: "CONFLICT" | "RATE_LIMITED") =>
      editorReducer(edited(), { type: "build-failed", prompt: "perfumes", failure: { kind: "gateway", error: { code, retryAfter: 60 } }, now: 0 });
    const reloaded = editorReducer(failed("CONFLICT"), { type: "draft-reloaded" });
    expect(reloaded).toEqual(start());
    const limited = failed("RATE_LIMITED");
    expect(editorReducer(limited, { type: "draft-reloaded" }).operation).toEqual(limited.operation);
  });
});

const request = { revisionId: "rev-old", previousId: "rev-1", undoable: true };

describe("viewing an earlier version", () => {
  it("shows a version without touching unsaved changes", () => {
    const viewing = editorReducer(start(), { type: "view-opened", revisionId: "rev-0", snapshot: next });
    expect(viewing.viewing).toEqual({ revisionId: "rev-0", snapshot: next });
    expect(viewing.edit).toBeNull();
  });

  it("keeps a version that cannot be shown as a null snapshot", () => {
    const viewing = editorReducer(start(), { type: "view-opened", revisionId: "rev-0", snapshot: null });
    expect(viewing.viewing).toEqual({ revisionId: "rev-0", snapshot: null });
  });

  it("goes back to the draft when the view is closed, and closing twice changes nothing", () => {
    const viewing = editorReducer(start(), { type: "view-opened", revisionId: "rev-0", snapshot: next });
    const closed = editorReducer(viewing, { type: "view-closed" });
    expect(closed.viewing).toBeNull();
    expect(editorReducer(closed, { type: "view-closed" })).toBe(closed);
  });

  it("returns to the draft first when a build is requested from an earlier version", () => {
    const viewing = editorReducer(start(), { type: "view-opened", revisionId: "rev-0", snapshot: next });
    const building = editorReducer(viewing, { type: "build-requested", prompt: "perfumes" });
    expect(building.viewing).toBeNull();
    expect(building.operation).toEqual({ kind: "generating", prompt: "perfumes" });
  });

  it("drops the view when a build result arrives", () => {
    const viewing = editorReducer(start(), { type: "view-opened", revisionId: "rev-0", snapshot: next });
    const done = editorReducer(
      editorReducer(viewing, { type: "build-requested", prompt: "perfumes" }),
      { type: "build-succeeded", prompt: "perfumes", revisionId: "rev-2", summary: "Edited 1 section", usedFallback: false },
    );
    expect(done.viewing).toBeNull();
  });

  it("is not opened while a restore is running", () => {
    const restoring = editorReducer(start(), { type: "restore-requested", request });
    expect(editorReducer(restoring, { type: "view-opened", revisionId: "rev-0", snapshot: next })).toBe(restoring);
  });
});

describe("restoring a version", () => {
  it("starts at once and keeps the version being restored on screen until it is done", () => {
    const viewing = editorReducer(start(), { type: "view-opened", revisionId: "rev-old", snapshot: next });
    const restoring = editorReducer(viewing, { type: "restore-requested", request });
    expect(restoring.transition).toEqual({ kind: "restoring", request });
    expect(restoring.confirming).toBeNull();
    expect(restoring.viewing).toBe(viewing.viewing);
    expect(editorReducer(restoring, { type: "view-closed" })).toBe(restoring);
    expect(editorReducer(restoring, { type: "restore-finished" }).viewing).toBeNull();
  });

  it("closes another version that was open when an undo starts", () => {
    const viewing = editorReducer(start(), { type: "view-opened", revisionId: "rev-other", snapshot: next });
    expect(editorReducer(viewing, { type: "restore-requested", request }).viewing).toBeNull();
  });

  it("asks first when there are unsaved changes, and starts after the confirmation", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next, saved: loaded });
    const asked = editorReducer(edited, { type: "restore-requested", request });
    expect(asked.transition).toBeNull();
    expect(asked.confirming).toEqual({ kind: "restore", request });
    const restoring = editorReducer(asked, { type: "restore-confirmed" });
    expect(restoring.transition).toEqual({ kind: "restoring", request });
    expect(restoring.confirming).toBeNull();
  });

  it("does nothing when the user keeps the unsaved changes", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next, saved: loaded });
    const asked = editorReducer(edited, { type: "restore-requested", request });
    const kept = editorReducer(asked, { type: "confirm-cancelled" });
    expect(kept.confirming).toBeNull();
    expect(kept.transition).toBeNull();
    expect(kept.edit?.snapshot).toBe(next);
  });

  it("leaves nothing unsaved and drops the last build result when it finishes", () => {
    const built = editorReducer(start(), {
      type: "build-succeeded",
      prompt: "perfumes",
      revisionId: "rev-2",
      summary: "Edited 1 section",
      usedFallback: false,
    });
    const restoring = editorReducer(built, { type: "restore-requested", request: { ...request, previousId: "rev-2" } });
    const done = editorReducer(restoring, { type: "restore-finished" });
    expect(done.transition).toBeNull();
    expect(done.outcome).toBeNull();
    expect(isDirty(done)).toBe(false);
  });

  it("ends the transition without moving anything when the gateway refuses", () => {
    const restoring = editorReducer(start(), { type: "restore-requested", request });
    const failed = editorReducer(restoring, { type: "transition-failed" });
    expect(failed.transition).toBeNull();
    expect(editorReducer(failed, { type: "transition-failed" })).toBe(failed);
  });

  it("never runs two restores at once, even when clicked twice", () => {
    const restoring = editorReducer(start(), { type: "restore-requested", request });
    expect(editorReducer(restoring, { type: "restore-requested", request: { ...request, revisionId: "rev-other" } })).toBe(restoring);
  });

  it("is refused while a build runs, and a build is refused while a restore runs", () => {
    const building = editorReducer(start(), { type: "build-requested", prompt: "uno" });
    expect(editorReducer(building, { type: "restore-requested", request })).toBe(building);
    const restoring = editorReducer(start(), { type: "restore-requested", request });
    expect(editorReducer(restoring, { type: "build-requested", prompt: "dos" })).toBe(restoring);
  });

});

describe("publishing", () => {
  it("starts once and blocks a second start until it finishes", () => {
    const publishing = editorReducer(start(), { type: "publish-started" });
    expect(publishing.transition).toEqual({ kind: "publishing" });
    expect(editorReducer(publishing, { type: "publish-started" })).toBe(publishing);
    expect(editorReducer(publishing, { type: "publish-finished" }).transition).toBeNull();
  });

  it("does not start while a restore or a build runs", () => {
    const restoring = editorReducer(start(), { type: "restore-requested", request });
    expect(editorReducer(restoring, { type: "publish-started" })).toBe(restoring);
    const building = editorReducer(start(), { type: "build-requested", prompt: "uno" });
    expect(editorReducer(building, { type: "publish-started" })).toBe(building);
  });

  it("does not let a publish end a restore", () => {
    const restoring = editorReducer(start(), { type: "restore-requested", request });
    expect(editorReducer(restoring, { type: "publish-finished" })).toBe(restoring);
  });

});

describe("edits and a draft that moves elsewhere", () => {
  it("keeps the version the first edit was made on, so saving later meets a conflict", () => {
    const loaded = { revisionId: "rev-1", snapshot: createDefaultSnapshot("Shop", "en") };
    const bigger = { ...loaded.snapshot, theme: { ...loaded.snapshot.theme, scale: "lg" as const } };
    const first = editorReducer(createEditorState(loaded), { type: "edited", snapshot: bigger, saved: loaded });
    const moved = { revisionId: "rev-2", snapshot: loaded.snapshot };
    const second = editorReducer(first, { type: "edited", snapshot: { ...bigger, language: "es" }, saved: moved });
    expect(second.edit?.baseRevisionId).toBe("rev-1");
  });

  it("asks before building over work the snapshot does not hold", () => {
    const state = createEditorState({ revisionId: "rev-1", snapshot: createDefaultSnapshot("Shop", "en") });
    expect(editorReducer(state, { type: "build-requested", prompt: "shoes", unsaved: true }).confirming?.kind).toBe("build");
  });
});

describe("one change of the assistant", () => {
  const asked = () => editorReducer(start(), { type: "change-requested", prompt: "título más grande" });

  it("does not ask about unsaved work, because it is made on top of it", () => {
    const edited = editorReducer(start(), { type: "edited", snapshot: next, saved: loaded });
    const state = editorReducer(edited, { type: "change-requested", prompt: "título más grande" });
    expect(state.operation).toEqual({ kind: "changing", prompt: "título más grande" });
    expect(state.confirming).toBeNull();
    expect(state.edit).toEqual(edited.edit);
  });

  it("keeps what the assistant answered, with the store before and after", () => {
    const state = editorReducer(asked(), { type: "change-finished", prompt: "título más grande", reply: "Listo.", change: { before: base, after: next } });
    expect(state.operation).toEqual({ kind: "idle" });
    expect(state.answer).toEqual({ prompt: "título más grande", reply: "Listo.", change: { before: base, after: next }, sequence: 1 });
  });

  it("waits for its turn: nothing else moves the draft meanwhile, and nothing starts it twice", () => {
    const busy = asked();
    const request = { revisionId: "rev-0", previousId: "rev-1", undoable: true };
    expect(editorReducer(busy, { type: "change-requested", prompt: "otra cosa" })).toBe(busy);
    expect(editorReducer(busy, { type: "build-requested", prompt: "otra tienda" })).toBe(busy);
    expect(editorReducer(busy, { type: "restore-requested", request })).toBe(busy);
    expect(editorReducer(busy, { type: "publish-started" })).toBe(busy);
    const building = editorReducer(start(), { type: "build-requested", prompt: "perfumes" });
    expect(editorReducer(building, { type: "change-requested", prompt: "título" })).toBe(building);
  });

  it("says that a change failed, not a build, so that trying again asks for the same", () => {
    const state = editorReducer(asked(), { type: "change-failed", prompt: "título más grande", error: { code: "RATE_LIMITED", retryAfter: 60 }, now: 1000 });
    expect(state.operation).toMatchObject({ kind: "failed", task: "change", prompt: "título más grande", retryUntil: 61_000 });
  });

  it("forgets the answer when another store takes its place", () => {
    const answered = editorReducer(asked(), { type: "change-finished", prompt: "x", reply: "Listo.", change: null });
    const built = { type: "build-succeeded", prompt: "p", revisionId: "rev-2", summary: "s", usedFallback: false } as const;
    expect(editorReducer(answered, built).answer).toBeNull();
    expect(editorReducer(answered, { type: "draft-reloaded" }).answer).toBeNull();
  });
});

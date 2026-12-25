import { describe, expect, it } from "vitest";
import { createDefaultSnapshot, type StoreSnapshot } from "@/contract";
import type { CompositionEdit, CompositionProps } from "@/contract";
import { moveOnPhone, showOnPhone } from "@/features/blocks/composition/phone-order";
import { NO_HISTORY, canRedo, canUndo, record, redo, undo, type EditHistory } from "./edit-history";
import { applyEdits, customizeSection } from "./layer-edits";

const start = createDefaultSnapshot("Casa Prueba");
const withHeadline = (snapshot: StoreSnapshot, headline: string): StoreSnapshot => ({
  ...snapshot,
  sections: snapshot.sections.map((section) => (section.type === "HeroBanner" ? { ...section, props: { ...section.props, headline } } : section)),
});
const withScale = (snapshot: StoreSnapshot, scale: "sm" | "md" | "lg"): StoreSnapshot => ({ ...snapshot, theme: { ...snapshot.theme, scale } });

// Applies a list of edits, each one some milliseconds after the last, and returns where it ends.
function edits(steps: readonly { readonly to: StoreSnapshot; readonly after?: number }[], from = start) {
  let [history, current, now]: [EditHistory, StoreSnapshot, number] = [NO_HISTORY, from, 0];
  for (const { to, after = 5000 } of steps) {
    now += after;
    history = record(history, current, to, now);
    current = to;
  }
  return { history, current };
}

function back(history: EditHistory, current: StoreSnapshot) {
  const step = undo(history, current);
  if (step === null) throw new Error("Nothing to undo");
  return step;
}

describe("the history of the edits", () => {
  it("goes back one edit at a time and forward again", () => {
    const [one, two] = [withScale(start, "sm"), withHeadline(withScale(start, "sm"), "Hola")];
    const { history, current } = edits([{ to: one }, { to: two }]);
    const first = back(history, current);
    expect(first.snapshot).toBe(one);
    const second = back(first.history, first.snapshot);
    expect(second.snapshot).toBe(start);
    expect(canUndo(second.history, second.snapshot)).toBe(false);
    const again = redo(second.history, second.snapshot);
    expect(again?.snapshot).toBe(one);
    expect(redo(again?.history ?? NO_HISTORY, one)?.snapshot).toBe(two);
  });

  it("takes a word typed without a pause as one edit", () => {
    const typed = ["H", "Ho", "Hol", "Hola"].map((text) => ({ to: withHeadline(start, text), after: 200 }));
    const { history, current } = edits(typed);
    expect(back(history, current).snapshot).toBe(start);
  });

  it("starts another edit after a pause, or in another field", () => {
    const paused = edits([{ to: withHeadline(start, "Hola") }, { to: withHeadline(start, "Hola a todos"), after: 3000 }]);
    expect(back(paused.history, paused.current).snapshot).toEqual(withHeadline(start, "Hola"));
    const other = edits([{ to: withHeadline(start, "Hola") }, { to: withScale(withHeadline(start, "Hola"), "lg"), after: 100 }]);
    expect(back(other.history, other.current).snapshot).toEqual(withHeadline(start, "Hola"));
  });

  it("keeps no step for a change that was taken back by hand", () => {
    const { history, current } = edits([{ to: withScale(start, "lg") }, { to: withScale(start, start.theme.scale), after: 300 }]);
    expect(canUndo(history, current)).toBe(false);
  });

  it("forgets what came after once something new is edited", () => {
    const { history, current } = edits([{ to: withScale(start, "sm") }]);
    const step = back(history, current);
    const next = record(step.history, step.snapshot, withHeadline(start, "Hola"), 90_000);
    expect(canRedo(next, withHeadline(start, "Hola"))).toBe(false);
  });

  it("does not continue a word after going back", () => {
    const one = withHeadline(start, "Hola");
    const { history, current } = edits([{ to: one }, { to: withScale(one, "lg"), after: 100 }]);
    const step = back(history, current);
    const next = record(step.history, step.snapshot, withHeadline(start, "Hola a"), 5200);
    expect(back(next, withHeadline(start, "Hola a")).snapshot).toBe(one);
  });

  // A build, a restore, discarding and another tab all put another store on screen. The steps are not about that one.
  it("does not go back from a store that it did not make", () => {
    const { history } = edits([{ to: withScale(start, "sm") }]);
    const other = withHeadline(start, "Made by the assistant");
    expect(canUndo(history, other)).toBe(false);
    expect(undo(history, other)).toBeNull();
    const next = record(history, other, withScale(other, "lg"), 90_000);
    const step = back(next, withScale(other, "lg"));
    expect(step.snapshot).toBe(other);
    expect(canUndo(step.history, step.snapshot)).toBe(false);
  });

  it("still goes back after saving, which leaves the store as it is", () => {
    const { history, current } = edits([{ to: withScale(start, "sm") }]);
    expect(canUndo(history, structuredClone(current))).toBe(true);
  });

  it("keeps the last hundred edits", () => {
    const steps = Array.from({ length: 130 }, (_, index) => ({ to: withHeadline(start, `Edit ${index}`) }));
    let { history, current } = edits(steps);
    let count = 0;
    for (let step = undo(history, current); step !== null; step = undo(history, current)) {
      ({ history, snapshot: current } = step);
      count += 1;
    }
    expect(count).toBe(100);
  });
});

describe("the history of a design made of layers", () => {
  const theme = start.theme;
  const heroId = start.sections.find(({ type }) => type === "HeroBanner")?.id ?? "";
  const customized = customizeSection(start, heroId, []);
  if (!customized.ok) throw new Error(customized.reason);
  const design = customized.snapshot;

  // One change of the layers, made by the same functions that the preview uses.
  function change(snapshot: StoreSnapshot, make: (props: CompositionProps) => readonly CompositionEdit[]): StoreSnapshot {
    return {
      ...snapshot,
      sections: snapshot.sections.map((section) => {
        if (section.type !== "Composition") return section;
        const result = applyEdits(section.props, make(section.props), theme);
        if (!result.ok) throw new Error(result.reason);
        return { ...section, props: result.props };
      }),
    };
  }

  it("takes back only the last of two quick changes to one layer on phones", () => {
    const moved = change(design, (props) => moveOnPhone(props, "title", 1));
    const hidden = change(moved, (props) => showOnPhone(props, "title", false));
    const { history, current } = edits([{ to: moved }, { to: hidden, after: 300 }], design);
    expect(back(history, current).snapshot).toEqual(moved);
  });
});

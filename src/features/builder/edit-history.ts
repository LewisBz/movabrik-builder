import type { StoreSnapshot } from "@/contract";
import { snapshotKey } from "./editor-state";

// Undo and redo of the edits made in this visit. The versions that the merchant saves are something else: those are kept
// for good.

interface Step {
  readonly before: StoreSnapshot;
  readonly after: StoreSnapshot;
  // The fields that it changed, to join what is typed in a row into one step.
  readonly fields: string;
  readonly at: number;
}

export interface EditHistory {
  readonly past: readonly Step[];
  readonly future: readonly Step[];
}

export interface HistoryMove {
  readonly history: EditHistory;
  readonly snapshot: StoreSnapshot;
}

export const NO_HISTORY: EditHistory = { past: [], future: [] };

const MAX_STEPS = 100;
const PAUSE_MS = 1000;

// The steps only count for the store they lead to. After a build, a restore or a change from another tab the store on
// screen is another one, so nobody has to remember to clear the history there.
export function canUndo({ past }: EditHistory, current: StoreSnapshot): boolean {
  const last = past.at(-1);
  return last !== undefined && same(last.after, current);
}

export function canRedo({ future }: EditHistory, current: StoreSnapshot): boolean {
  const next = future[0];
  return next !== undefined && same(next.before, current);
}

export function record(history: EditHistory, before: StoreSnapshot, after: StoreSnapshot, now: number): EditHistory {
  if (same(before, after)) return history;
  const past = canUndo(history, before) ? history.past : [];
  const last = past.at(-1);
  const fields = changedFields(before, after).join("\n");
  if (last === undefined || last.fields !== fields || now - last.at > PAUSE_MS) {
    return { past: [...past, { before, after, fields, at: now }].slice(-MAX_STEPS), future: [] };
  }
  const joined = { ...last, after, at: now };
  return { past: same(last.before, after) ? past.slice(0, -1) : [...past.slice(0, -1), joined], future: [] };
}

export function undo(history: EditHistory, current: StoreSnapshot): HistoryMove | null {
  const step = history.past.at(-1);
  if (step === undefined || !canUndo(history, current)) return null;
  // Closed, so what is typed next is a step of its own.
  const past = history.past.slice(0, -1).map((item, index, all) => (index === all.length - 1 ? { ...item, at: 0 } : item));
  return { history: { past, future: [step, ...history.future] }, snapshot: step.before };
}

export function redo(history: EditHistory, current: StoreSnapshot): HistoryMove | null {
  const [step, ...future] = history.future;
  if (step === undefined || !canRedo(history, current)) return null;
  return { history: { past: [...history.past, { ...step, at: 0 }], future }, snapshot: step.after };
}

function same(a: StoreSnapshot, b: StoreSnapshot): boolean {
  return a === b || snapshotKey(a) === snapshotKey(b);
}

// The paths of the values that differ, such as "sections.1.props.headline".
function changedFields(before: unknown, after: unknown, path = ""): readonly string[] {
  if (Object.is(before, after)) return [];
  // A whole part that comes or goes is never typed. The mark keeps it apart from what changes there next.
  if (before === undefined && isBranch(after)) return [`${path} +`];
  if (isBranch(before) && after === undefined) return [`${path} -`];
  if (!isBranch(before) || !isBranch(after) || Array.isArray(before) !== Array.isArray(after)) return [path];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].flatMap((key) => changedFields(before[key], after[key], `${path}.${key}`));
}

function isBranch(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

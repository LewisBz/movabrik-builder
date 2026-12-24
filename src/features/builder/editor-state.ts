import type { ErrorCode, GatewayError, StoreSnapshot } from "@/contract";

// Why a build did not produce a store. "invalid-output" means the gateway answered, but the snapshot did not
// pass validation against the catalogue, so the store on screen stays as it was.
export type GenerationFailure = { readonly kind: "gateway"; readonly error: GatewayError } | { readonly kind: "invalid-output" };

export type Operation =
  | { readonly kind: "idle" }
  | { readonly kind: "generating"; readonly prompt: string }
  | {
      readonly kind: "failed";
      readonly prompt: string;
      readonly failure: GenerationFailure;
      // Epoch milliseconds when a rate-limited request may be sent again, otherwise null.
      readonly retryUntil: number | null;
    };

export interface BuildOutcome {
  readonly prompt: string;
  // The change summary of the revision, as the contract words it.
  readonly summary: string;
  readonly usedFallback: boolean;
  // Counts successful builds in this editor, so a view can tell a new result from an old one.
  readonly sequence: number;
}

export interface EditorState {
  // The revision the working snapshot is based on. Every build and save sends it as the base.
  readonly baseRevisionId: string;
  readonly savedSnapshot: StoreSnapshot;
  readonly workingSnapshot: StoreSnapshot;
  readonly operation: Operation;
  // A build waiting for the user to confirm it may replace unsaved changes.
  readonly confirming: { readonly prompt: string } | null;
  readonly outcome: BuildOutcome | null;
}

export type EditorAction =
  | { readonly type: "reset"; readonly revisionId: string; readonly snapshot: StoreSnapshot }
  | { readonly type: "build-requested"; readonly prompt: string }
  | { readonly type: "build-confirmed" }
  | { readonly type: "build-cancelled" }
  | {
      readonly type: "build-succeeded";
      readonly prompt: string;
      readonly revisionId: string;
      readonly snapshot: StoreSnapshot;
      readonly summary: string;
      readonly usedFallback: boolean;
    }
  | {
      readonly type: "build-failed";
      readonly prompt: string;
      readonly failure: GenerationFailure;
      readonly now: number;
      // Set when the server already moved the draft pointer, so the next build uses the right base.
      readonly revisionId?: string;
    }
  | { readonly type: "failure-dismissed" }
  | { readonly type: "edited"; readonly snapshot: StoreSnapshot }
  | { readonly type: "saved"; readonly revisionId: string };

export type DraftStatus = "saved" | "unsaved" | "published-older";

const IDLE: Operation = { kind: "idle" };

export function createEditorState(revisionId: string, snapshot: StoreSnapshot): EditorState {
  return {
    baseRevisionId: revisionId,
    savedSnapshot: snapshot,
    workingSnapshot: snapshot,
    operation: IDLE,
    confirming: null,
    outcome: null,
  };
}

// Dirty by comparison, never by a flag: the working snapshot differs from the saved one.
export function isDirty(state: Pick<EditorState, "savedSnapshot" | "workingSnapshot">): boolean {
  return snapshotKey(state.workingSnapshot) !== snapshotKey(state.savedSnapshot);
}

// The text the top bar shows. Unsaved changes win over the publication state.
export function draftStatus(state: EditorState, publishedRevisionId: string | null): DraftStatus {
  if (isDirty(state)) return "unsaved";
  if (publishedRevisionId !== null && publishedRevisionId !== state.baseRevisionId) return "published-older";
  return "saved";
}

// Key order does not change a snapshot, so the comparison ignores it. Array order is kept: it is the page order.
export function snapshotKey(snapshot: StoreSnapshot): string {
  return JSON.stringify(sortObjectKeys(snapshot));
}

function sortObjectKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortObjectKeys);
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return Object.fromEntries(entries.map(([key, item]) => [key, sortObjectKeys(item)]));
  }
  return value;
}

// What an editor does when the draft pointer of the store no longer matches the revision it works on.
export type DraftMove = "none" | "follow" | "ask";

export function draftMove(state: EditorState, draftRevisionId: string, keptRevisionId: string | null): DraftMove {
  // While a request runs, the pointer moving is that request's own doing.
  if (draftRevisionId === state.baseRevisionId || state.operation.kind === "generating") return "none";
  // A request that met the change already says so, and offers to load the latest.
  if (failureCode(state.operation) === "CONFLICT") return "none";
  if (!isDirty(state)) return "follow";
  return draftRevisionId === keptRevisionId ? "none" : "ask";
}

function failureCode(operation: Operation): ErrorCode | null {
  if (operation.kind !== "failed" || operation.failure.kind !== "gateway") return null;
  return operation.failure.error.code;
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "reset": {
      const fresh = createEditorState(action.revisionId, action.snapshot);
      // A wait for the request limit still applies to the account, whichever revision is on screen.
      return failureCode(state.operation) === "RATE_LIMITED" ? { ...fresh, operation: state.operation } : fresh;
    }

    case "build-requested": {
      if (state.operation.kind === "generating") return state;
      if (isDirty(state)) return { ...state, confirming: { prompt: action.prompt } };
      return { ...state, confirming: null, operation: { kind: "generating", prompt: action.prompt } };
    }

    case "build-confirmed": {
      if (state.confirming === null || state.operation.kind === "generating") return state;
      return {
        ...state,
        confirming: null,
        operation: { kind: "generating", prompt: state.confirming.prompt },
      };
    }

    case "build-cancelled":
      return state.confirming === null ? state : { ...state, confirming: null };

    case "build-succeeded":
      return {
        ...state,
        baseRevisionId: action.revisionId,
        savedSnapshot: action.snapshot,
        workingSnapshot: action.snapshot,
        operation: IDLE,
        confirming: null,
        outcome: {
          prompt: action.prompt,
          summary: action.summary,
          usedFallback: action.usedFallback,
          sequence: (state.outcome?.sequence ?? 0) + 1,
        },
      };

    case "build-failed":
      return {
        ...state,
        baseRevisionId: action.revisionId ?? state.baseRevisionId,
        operation: {
          kind: "failed",
          prompt: action.prompt,
          failure: action.failure,
          retryUntil: retryUntilOf(action.failure, action.now),
        },
      };

    case "failure-dismissed":
      return state.operation.kind === "failed" ? { ...state, operation: IDLE } : state;

    case "edited":
      return { ...state, workingSnapshot: action.snapshot };

    case "saved":
      return { ...state, baseRevisionId: action.revisionId, savedSnapshot: state.workingSnapshot };
  }
}

function retryUntilOf(failure: GenerationFailure, now: number): number | null {
  if (failure.kind !== "gateway") return null;
  if (failure.error.code !== "RATE_LIMITED" || failure.error.retryAfter === undefined) return null;
  return now + failure.error.retryAfter * 1000;
}

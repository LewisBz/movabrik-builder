import type { ErrorCode, GatewayError, StoreRevision, StoreSnapshot } from "@/contract";

// Why a build did not produce a store. "invalid-output" means the gateway answered, but the snapshot did not
// pass validation against the catalogue, so the store on screen stays as it was.
export type GenerationFailure = { readonly kind: "gateway"; readonly error: GatewayError } | { readonly kind: "invalid-output" };

// What a request asks for: a whole store, or one change to the store that there is.
export type AssistantTask = "build" | "change";

export type Operation =
  | { readonly kind: "idle" }
  // `startedAt` is set when the editor finds a build that was already running.
  | { readonly kind: "generating"; readonly prompt: string; readonly startedAt?: number }
  // The assistant is working out one change. The store can be edited meanwhile: the change is made on what it is by then.
  | { readonly kind: "changing"; readonly prompt: string }
  | {
      readonly kind: "failed";
      readonly task: AssistantTask;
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
  // Counts successful builds in this editor, so a view can tell a new result from an old one. 0 is a build of an
  // earlier visit.
  readonly sequence: number;
  // The version the build made. The result is only shown while that version is the draft.
  readonly revisionId: string;
}

// What the assistant answered to a request for one change.
export interface AssistantAnswer {
  readonly prompt: string;
  readonly reply: string;
  // The store before and after, or null when nothing changed.
  readonly change: { readonly before: StoreSnapshot; readonly after: StoreSnapshot } | null;
  // Tells a new answer from an old one.
  readonly sequence: number;
}

// The build that made a version, read back from it. A merchant who comes back finds the last change and the profit where
// they left them, not an editor that looks as if nothing had been built. Null for a version saved by hand.
export function buildOf(revision: StoreRevision | undefined): BuildOutcome | null {
  if (revision === undefined || revision.authorType !== "AI") return null;
  return {
    prompt: revision.message.replace(/^Generated: /, ""),
    summary: revision.diffSummary,
    usedFallback: false,
    sequence: 0,
    revisionId: revision.id,
  };
}

// An earlier version shown in the preview. It never changes the draft. `snapshot` is null when nothing of
// the version can be read, so it cannot be shown.
export interface Viewing {
  readonly revisionId: string;
  readonly snapshot: StoreSnapshot | null;
}

export interface RestoreRequest {
  readonly revisionId: string;
  // The draft the store pointed at when the request was made. Undo returns to it.
  readonly previousId: string;
  // False for the undo itself, so an undo never offers another undo.
  readonly undoable: boolean;
}

// A request that waits for the user to confirm it may replace unsaved changes.
export type Confirming = { readonly kind: "build"; readonly prompt: string } | { readonly kind: "restore"; readonly request: RestoreRequest };

// Work that moves the draft or the published version. Only one runs at a time.
export type Transition = { readonly kind: "restoring"; readonly request: RestoreRequest } | { readonly kind: "publishing" };

// Changes that exist only in this editor, and the version they started from.
export interface LocalEdit {
  readonly baseRevisionId: string;
  readonly snapshot: StoreSnapshot;
}

// What this editor is doing. The draft itself is not kept here: it comes from the pointer of the store.
export interface EditorState {
  readonly edit: LocalEdit | null;
  readonly operation: Operation;
  readonly confirming: Confirming | null;
  readonly outcome: BuildOutcome | null;
  readonly answer: AssistantAnswer | null;
  readonly viewing: Viewing | null;
  readonly transition: Transition | null;
}

export type EditorAction =
  // The user chose the draft the gateway holds over what this editor has.
  | { readonly type: "draft-reloaded" }
  // `unsaved` marks work the snapshot does not hold, such as a field with wrong text.
  | { readonly type: "build-requested"; readonly prompt: string; readonly unsaved?: boolean }
  | { readonly type: "build-confirmed" }
  | { readonly type: "confirm-cancelled" }
  | {
      readonly type: "build-succeeded";
      readonly prompt: string;
      readonly revisionId: string;
      readonly summary: string;
      readonly usedFallback: boolean;
    }
  | { readonly type: "build-failed"; readonly prompt: string; readonly failure: GenerationFailure; readonly now: number }
  | { readonly type: "change-requested"; readonly prompt: string }
  // The change itself arrives as "edited", like any other.
  | { readonly type: "change-finished"; readonly prompt: string; readonly reply: string; readonly change: AssistantAnswer["change"] }
  | { readonly type: "change-failed"; readonly prompt: string; readonly error: GatewayError; readonly now: number }
  | { readonly type: "failure-dismissed" }
  // `saved` is the version the change is made on: an edit that returns to it is no edit.
  | { readonly type: "edited"; readonly snapshot: StoreSnapshot; readonly saved: { readonly revisionId: string; readonly snapshot: StoreSnapshot } }
  | { readonly type: "saved" }
  | { readonly type: "view-opened"; readonly revisionId: string; readonly snapshot: StoreSnapshot | null }
  | { readonly type: "view-closed" }
  | { readonly type: "restore-requested"; readonly request: RestoreRequest; readonly unsaved?: boolean }
  | { readonly type: "restore-confirmed" }
  | { readonly type: "restore-finished" }
  | { readonly type: "publish-started" }
  | { readonly type: "publish-finished" }
  // A restore or publish that the gateway refused: nothing moved, so the transition simply ends.
  | { readonly type: "transition-failed" };

export type DraftStatus = "saved" | "unsaved" | "unpublished";

const IDLE: Operation = { kind: "idle" };

// `working` is what the editor shows when it differs from the loaded version.
export function createEditorState(
  loaded: { readonly revisionId: string; readonly snapshot: StoreSnapshot },
  working: StoreSnapshot = loaded.snapshot,
): EditorState {
  return { edit: localEdit(loaded, working), operation: IDLE, confirming: null, outcome: null, answer: null, viewing: null, transition: null };
}

// Dirty by comparison, never by a flag: an edit is only kept while it differs from the version it started from.
function localEdit(saved: { readonly revisionId: string; readonly snapshot: StoreSnapshot }, snapshot: StoreSnapshot): LocalEdit | null {
  return snapshotKey(snapshot) === snapshotKey(saved.snapshot) ? null : { baseRevisionId: saved.revisionId, snapshot };
}

export function isDirty(state: Pick<EditorState, "edit">): boolean {
  return state.edit !== null;
}

// The text the top bar shows. Unsaved changes win over the publication state.
export function draftStatus(state: EditorState, draftRevisionId: string, publishedRevisionId: string | null): DraftStatus {
  if (isDirty(state)) return "unsaved";
  if (publishedRevisionId !== null && publishedRevisionId !== draftRevisionId) return "unpublished";
  return "saved";
}

// Key order does not change a snapshot, so the comparison ignores it. Array order is kept: it is the page order.
// Snapshots are never changed in place, so each one is only written out once.
export function snapshotKey(snapshot: StoreSnapshot): string {
  const known = KEYS.get(snapshot);
  if (known !== undefined) return known;
  const key = JSON.stringify(sortObjectKeys(snapshot));
  KEYS.set(snapshot, key);
  return key;
}

const KEYS = new WeakMap<StoreSnapshot, string>();

function sortObjectKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortObjectKeys);
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return Object.fromEntries(entries.map(([key, item]) => [key, sortObjectKeys(item)]));
  }
  return value;
}

// Only unsaved changes can disagree with a draft that moved: the user chooses between the two.
export function changedElsewhere(state: EditorState, draftRevisionId: string, keptRevisionId: string | null): boolean {
  if (state.edit === null || state.edit.baseRevisionId === draftRevisionId) return false;
  if (isBusy(state)) return false;
  // A request that met the change already says so, and offers to load the latest.
  return failureCode(state.operation) !== "CONFLICT" && draftRevisionId !== keptRevisionId;
}

function failureCode(operation: Operation): ErrorCode | null {
  if (operation.kind !== "failed" || operation.failure.kind !== "gateway") return null;
  return operation.failure.error.code;
}

// The assistant is working, or the draft or the published version is moving. Only one of them runs at a time.
export function isBusy({ operation, transition }: Pick<EditorState, "operation" | "transition">): boolean {
  return isAssistantBusy(operation) || transition !== null;
}

export function isAssistantBusy({ kind }: Operation): boolean {
  return kind === "generating" || kind === "changing";
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "draft-reloaded":
      return {
        ...state,
        edit: null,
        // A wait for the request limit still applies to the account, whichever version is on screen.
        operation: failureCode(state.operation) === "RATE_LIMITED" ? state.operation : IDLE,
        confirming: null,
        answer: null,
      };

    case "build-requested": {
      if (isBusy(state)) return state;
      // Building from an earlier version starts from the draft, so the view returns to it first.
      const base = { ...state, viewing: null };
      if (isDirty(state) || action.unsaved) return { ...base, confirming: { kind: "build", prompt: action.prompt } };
      return { ...base, confirming: null, operation: { kind: "generating", prompt: action.prompt } };
    }

    case "build-confirmed": {
      if (state.confirming?.kind !== "build" || isBusy(state)) return state;
      return { ...state, confirming: null, operation: { kind: "generating", prompt: state.confirming.prompt } };
    }

    case "confirm-cancelled":
      return state.confirming === null ? state : { ...state, confirming: null };

    case "build-succeeded":
      return {
        ...state,
        edit: null,
        operation: IDLE,
        confirming: null,
        viewing: null,
        answer: null,
        outcome: {
          prompt: action.prompt,
          summary: action.summary,
          usedFallback: action.usedFallback,
          sequence: (state.outcome?.sequence ?? 0) + 1,
          revisionId: action.revisionId,
        },
      };

    case "build-failed":
      return {
        ...state,
        operation: { kind: "failed", task: "build", prompt: action.prompt, failure: action.failure, retryUntil: retryUntilOf(action.failure, action.now) },
      };

    case "change-requested":
      if (isBusy(state)) return state;
      // The change is made on the draft, so the view returns to it.
      return { ...state, viewing: null, operation: { kind: "changing", prompt: action.prompt } };

    case "change-finished": {
      const { prompt, reply, change } = action;
      return { ...state, operation: IDLE, answer: { prompt, reply, change, sequence: (state.answer?.sequence ?? 0) + 1 } };
    }

    case "change-failed": {
      const failure: GenerationFailure = { kind: "gateway", error: action.error };
      return { ...state, operation: { kind: "failed", task: "change", prompt: action.prompt, failure, retryUntil: retryUntilOf(failure, action.now) } };
    }

    case "failure-dismissed":
      return state.operation.kind === "failed" ? { ...state, operation: IDLE } : state;

    case "edited":
    {
      // Further edits stay based on the version the first one was made on, so a draft that moved elsewhere in
      // between still answers with a conflict instead of being written over.
      const revisionId = state.edit?.baseRevisionId ?? action.saved.revisionId;
      return { ...state, edit: localEdit({ revisionId, snapshot: action.saved.snapshot }, action.snapshot) };
    }

    case "saved":
      return { ...state, edit: null };

    case "view-opened":
      if (state.transition?.kind === "restoring") return state;
      return { ...state, viewing: { revisionId: action.revisionId, snapshot: action.snapshot } };

    case "view-closed":
      // The version being restored stays on screen until it is the draft.
      return state.viewing === null || state.transition?.kind === "restoring" ? state : { ...state, viewing: null };

    case "restore-requested": {
      if (isBusy(state)) return state;
      // The version being restored stays on screen; any other one is closed.
      const viewing = state.viewing?.revisionId === action.request.revisionId ? state.viewing : null;
      if (isDirty(state) || action.unsaved) return { ...state, viewing, confirming: { kind: "restore", request: action.request } };
      return { ...state, viewing, confirming: null, transition: { kind: "restoring", request: action.request } };
    }

    case "restore-confirmed": {
      if (state.confirming?.kind !== "restore" || isBusy(state)) return state;
      return { ...state, confirming: null, transition: { kind: "restoring", request: state.confirming.request } };
    }

    case "restore-finished":
      if (state.transition?.kind !== "restoring") return state;
      // The last build result no longer describes what the user sees.
      return { ...state, edit: null, viewing: null, transition: null, outcome: null, answer: null };

    case "publish-started":
      if (isBusy(state)) return state;
      return { ...state, transition: { kind: "publishing" } };

    case "publish-finished":
      return state.transition?.kind === "publishing" ? { ...state, transition: null } : state;

    case "transition-failed":
      return state.transition === null ? state : { ...state, transition: null };
  }
}

function retryUntilOf(failure: GenerationFailure, now: number): number | null {
  if (failure.kind !== "gateway") return null;
  if (failure.error.code !== "RATE_LIMITED" || failure.error.retryAfter === undefined) return null;
  return now + failure.error.retryAfter * 1000;
}

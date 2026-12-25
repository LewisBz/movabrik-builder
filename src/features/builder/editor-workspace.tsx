"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  toPublicProduct,
  validateSnapshot,
  type EditFocus,
  type GenerationResult,
  type Result,
  type Store,
  type StoreRevision,
  type StoreSnapshot,
  type StorefrontGateway,
} from "@/contract";
import { ConfirmDialog, TabPanel, Tabs, useToast } from "@/components/ui";
import { describeError } from "@/config/errors";
import { useGatewayAction } from "@/features/gateway/hooks";
import { useGateway } from "@/features/gateway/gateway-context";
import { dropMissingProducts } from "@/features/blocks/stored-snapshot";
import { SECTION_LABELS } from "@/features/blocks/section-labels";
import { useCurrentStore } from "@/features/shell/current-store";
import { PublishControl, type StoreSettingsChanges } from "@/features/versions/publish-control";
import { publishStore, type PublishResult } from "@/features/versions/publish-flow";
import { buildVersionRows, type VersionRow } from "@/features/versions/revision-rows";
import { exactDate } from "@/features/versions/relative-time";
import { summaryText } from "@/features/versions/summary-text";
import { ViewingBar } from "@/features/versions/version-viewing-bar";
import { VersionsPanel } from "@/features/versions/versions-panel";
import { useCopy, useLanguage } from "@/i18n/language-context";
import {
  buildOf,
  changedElsewhere,
  createEditorState,
  draftStatus,
  editorReducer,
  isAssistantBusy,
  isBusy,
  isDirty,
  snapshotKey,
  type AssistantTask,
  type RestoreRequest,
} from "./editor-state";
import { removeSection, setNavbarName, summarizeChange, type EditResult } from "./manual-edits";
import { MANUAL_EDITS_COPY } from "./manual-edits-copy";
import { PREVIEW_COPY } from "./preview-copy";
import { TOP_BAR_COPY } from "./top-bar-copy";
import { WORKSPACE_COPY } from "./workspace-copy";
import { SectionsPanel } from "./sections-panel";
import { DesignPanel } from "./design-panel";
import { SaveVersion } from "./save-version";
import type { UnsavedEdits } from "./unsaved-store";
import { useUnsavedRecovery } from "./use-unsaved-recovery";
import { useLeaveGuard } from "./use-leave-guard";
import { useUndoKeys } from "./use-undo-keys";
import { customizeSection } from "./layer-edits";
import { applyStoreEdits } from "./store-edits";
import { ASSISTANT_COPY } from "./assistant-copy";
import { layerName } from "./layers/layer-names";
import { LAYERS_COPY } from "./layers/layers-copy";
import { useLayerTools } from "./layers/use-layer-tools";
import { NO_HISTORY, canRedo, canUndo, record, redo, undo, type EditHistory, type HistoryMove } from "./edit-history";
import { RecoveryDialog } from "./recovery-dialog";
import { EditorNav, type EditorView } from "./editor-nav";
import { fieldKey, removeListDrafts, type InvalidDraft } from "./field-rules";
import { toPublicStore, type Workspace } from "./load-draft";
import { writePromptDraft, type PromptBox } from "./prompt-draft";
import { runningBuild, startBuild } from "./running-build";
import { useDraft } from "./use-draft";
import { AssistantPanel } from "./assistant-panel";
import { PreviewPane } from "./preview-pane";
import { TopBar, type EditSteps } from "./top-bar";

export type DeviceChoice = "phone" | "tablet" | "desktop";
export type PaneChoice = "assistant" | "preview";
export type LeftTab = "assistant" | "sections" | "design" | "versions";
// What the assistant did last. The words of a build are written in the language of the screen when the notice is shown.
export type BuildNotice = { readonly kind: "fallback" } | { readonly kind: "built"; readonly summary: string } | { readonly kind: "changed" };

export interface WorkspaceSession {
  readonly box: PromptBox;
  readonly history: readonly string[];
  readonly onBuilt: (built: { readonly prompt: string; readonly usedFallback: boolean; readonly summary: string }) => void;
  readonly onAnswered: (answer: { readonly prompt: string; readonly changed: boolean }) => void;
  readonly device: DeviceChoice;
  readonly onDeviceChange: (device: DeviceChoice) => void;
  readonly pane: PaneChoice;
  readonly onPaneChange: (pane: PaneChoice) => void;
  readonly notice: BuildNotice | null;
  readonly onNotice: (notice: BuildNotice | null) => void;
}

export type LoadedWorkspace = Workspace & { readonly snapshot: StoreSnapshot };

const LEFT_TABS = ["assistant", "sections", "design", "versions"] as const;

function withoutKeys(drafts: Readonly<Record<string, InvalidDraft>>, keep: (key: string) => boolean): Readonly<Record<string, InvalidDraft>> {
  const kept = Object.entries(drafts).filter(([key]) => keep(key));
  return kept.length === Object.keys(drafts).length ? drafts : Object.fromEntries(kept);
}

const NARROW_QUERY = "(max-width: 63.99rem)";

export function EditorWorkspace({
  store,
  workspace,
  session,
}: {
  readonly store: Store;
  readonly workspace: LoadedWorkspace;
  readonly session: WorkspaceSession;
}) {
  const toast = useToast();
  const language = useLanguage();
  const copy = useCopy(WORKSPACE_COPY);
  const bar = useCopy(TOP_BAR_COPY);
  const gateway = useGateway();
  // A build started before the user left this page is still running: the editor comes back to it. It is kept from the
  // first render, because it can end before the effect that follows it runs.
  const [resumed] = useState(() => runningBuild(gateway, store.id));
  const [editor, dispatch] = useReducer(editorReducer, workspace, (loaded) => {
    const fresh = createEditorState(loaded);
    return resumed === undefined
      ? fresh
      : { ...fresh, operation: { kind: "generating" as const, prompt: resumed.prompt, startedAt: resumed.startedAt } };
  });
  const [leftTab, setLeftTab] = useState<LeftTab>("assistant");
  const alive = useRef(true);
  // The request this editor already took care of. Each new request is another object.
  const handled = useRef<typeof editor.operation | null>(null);
  const restoreFlight = useRef(false);
  const publishing = useRef(false);
  const restoreToast = useRef<number | null>(null);
  // Versions this editor made or restored itself, so their arrival is not announced as a change from elsewhere.
  const ownMoves = useRef(new Set<string>());
  const [keptRevisionId, setKeptRevisionId] = useState<string | null>(null);
  const { change } = useCurrentStore();
  const importer = useGatewayAction((client: StorefrontGateway, storeId: string) => client.importCatalog(storeId));
  const draft = useDraft(store, workspace);
  const { products, remember } = draft;
  const draftSnapshot = draft.revision?.snapshot ?? workspace.snapshot;
  const productIds = products.map((product) => product.id);
  const snapshot = editor.edit?.snapshot ?? draftSnapshot;
  // Block selection and the invalid fields live here, so they survive a change of tab or block.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Readonly<Record<string, InvalidDraft>>>({});
  const [history, setHistory] = useState<EditHistory>(NO_HISTORY);
  // A version the user asked to view while there are unsaved changes.
  const [pendingView, setPendingView] = useState<VersionRow | null>(null);

  // The newest store, draft and editor, for handlers that run after an await.
  // The language is here too, so the handlers that run after an await write their words in the current one.
  const latest = useRef({ store, editor, draftId: draft.revisionId, snapshot, draftSnapshot, productIds, language });
  useEffect(() => {
    latest.current = { store, editor, draftId: draft.revisionId, snapshot, draftSnapshot, productIds, language };
  });

  const locked = editor.operation.kind === "generating" || editor.transition !== null;
  const invalidCount = Object.keys(drafts).length;
  const dirty = isDirty(editor) || invalidCount > 0;
  const unsavedFields = useRef(false);
  useEffect(() => {
    unsavedFields.current = invalidCount > 0;
  }, [invalidCount]);

  // Applies one manual edit to the newest snapshot. A refused edit changes nothing and returns its reason.
  function edit(compute: (current: StoreSnapshot) => EditResult): EditResult {
    const current = latest.current;
    if (current.editor.operation.kind === "generating" || current.editor.transition !== null) {
      return { ok: false, reason: MANUAL_EDITS_COPY[current.language].waitForChange };
    }
    const result = compute(current.snapshot);
    if (!result.ok) return result;
    const now = Date.now();
    setHistory((steps) => record(steps, current.snapshot, result.snapshot, now));
    show(result.snapshot);
    return result;
  }

  // Puts an edited store on screen, as unsaved changes on top of the draft.
  function show(next: StoreSnapshot) {
    const current = latest.current;
    if (current.editor.viewing !== null) dispatch({ type: "view-closed" });
    dispatch({ type: "edited", snapshot: next, saved: { revisionId: current.draftId, snapshot: current.draftSnapshot } });
  }

  // Goes to another step of the history. Wrong texts are not in the store, so the first undo only clears them.
  function travel(to: (steps: EditHistory, current: StoreSnapshot) => HistoryMove | null) {
    if (invalidCount > 0) {
      setDrafts({});
      return;
    }
    const step = to(history, snapshot);
    if (step === null) return;
    setHistory(step.history);
    show(step.snapshot);
  }

  function setDraft(entry: InvalidDraft) {
    setDrafts((all) => ({ ...all, [entry.key]: entry }));
  }

  function clearDraft(key: string) {
    setDrafts((all) => withoutKeys(all, (item) => item !== key));
  }

  function dropDrafts(prefix: string) {
    setDrafts((all) => withoutKeys(all, (key) => !key.startsWith(prefix)));
  }

  function removeItemDrafts(list: string, index: number) {
    setDrafts((all) => removeListDrafts(all, list, index));
  }

  // The unsaved work: kept in this browser while it exists, and asked about when a later visit finds it.
  const unsaved = useMemo<UnsavedEdits | null>(() => {
    const pending = Object.values(drafts);
    if (editor.edit === null && pending.length === 0) return null;
    return {
      baseRevisionId: editor.edit?.baseRevisionId ?? store.draftRevId,
      edited: editor.edit !== null,
      snapshot: editor.edit?.snapshot ?? draftSnapshot,
      drafts: pending,
    };
  }, [editor.edit, drafts, store.draftRevId, draftSnapshot]);
  const recovery = useUnsavedRecovery({
    storeId: store.id,
    productIds,
    current: unsaved,
    isStale: (saved) => saved.drafts.length === 0 && (!saved.edited || snapshotKey(saved.snapshot) === snapshotKey(latest.current.draftSnapshot)),
  });
  const leaveQuestion = useLeaveGuard(dirty);

  const dismissToast = toast.dismiss;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // Its Undo belongs to this editor and would do nothing after it is gone.
      if (restoreToast.current !== null) dismissToast(restoreToast.current);
    };
  }, [dismissToast]);

  const { operation, transition } = editor;
  const baseRevisionId = editor.edit?.baseRevisionId ?? store.draftRevId;
  // A version that has become the draft is no longer an earlier one.
  const viewing = editor.viewing?.revisionId === draft.revisionId ? null : editor.viewing;
  const onBuilt = session.onBuilt;

  const { onNotice } = session;
  const showToast = toast.show;

  // The reducer decides when a build starts; this effect performs the request, or follows the one that is already
  // running for this store. It runs again when the store or the products change, also just after the build ended and
  // before the screen knows it, so a request is remembered instead of a "running" mark: it is never sent twice.
  useEffect(() => {
    if (operation.kind !== "generating" || handled.current === operation) return;
    // Only the first request this editor takes care of can be the one it came back to.
    const known = handled.current === null ? resumed : undefined;
    handled.current = operation;
    const { prompt } = operation;
    const productIds = products.map((product) => product.id);

    const build =
      known ??
      runningBuild(gateway, store.id) ??
      startBuild(gateway, store.id, prompt, async (onWritten) => {
        let accepted = false;
        const result = await change(async (client) => {
          const answer = await client.generateStore({ storeId: store.id, prompt, baseRevId: baseRevisionId });
          if (!answer.ok) return answer;
          // The gateway already checked the snapshot; the page checks it again before it is shown.
          const checked = validateSnapshot(answer.data.revision.snapshot, productIds);
          if (checked.ok) {
            accepted = true;
            onWritten({ ...answer.data.revision, snapshot: checked.data });
          }
          return answer;
        });
        return { result, accepted };
      });
    const me = Symbol("editor");
    build.follower = me;

    void build.written.then((revision) => {
      if (revision === null) return;
      ownMoves.current.add(revision.id);
      remember(revision);
    });
    void build.done.then(({ result, accepted }) => {
      if (!alive.current) {
        // The user is on another page, and no other editor took over: say how it ended there.
        if (build.follower === me) announceAway(result, accepted);
        return;
      }
      if (!result.ok) {
        dispatch({ type: "build-failed", prompt, failure: { kind: "gateway", error: result.error }, now: Date.now() });
        return;
      }
      if (!accepted) {
        dispatch({ type: "build-failed", prompt, failure: { kind: "invalid-output" }, now: Date.now() });
        return;
      }
      const { revision, usedFallback } = result.data;
      setDrafts({});
      setSelectedId(null);
      dispatch({ type: "build-succeeded", prompt, revisionId: revision.id, summary: revision.diffSummary, usedFallback });
      onBuilt({ prompt, usedFallback, summary: revision.diffSummary });
    });

    function announceAway(result: Result<GenerationResult>, accepted: boolean) {
      const text = WORKSPACE_COPY[latest.current.language];
      if (!result.ok || !accepted) {
        showToast({ tone: "danger", title: text.buildFailedToast, description: text.buildFailedDescription });
        return;
      }
      if (!result.data.usedFallback) writePromptDraft(store.id, "");
      showToast({ tone: "success", title: text.readyToast, description: text.readyDescription });
    }
  }, [operation, resumed, baseRevisionId, change, gateway, store.id, products, remember, onBuilt, showToast]);

  // The draft moved in another tab, or while this page was away: the screen already shows it, so say so.
  const announced = useRef(draft.revisionId);
  useEffect(() => {
    if (announced.current === draft.revisionId) return;
    announced.current = draft.revisionId;
    if (ownMoves.current.delete(draft.revisionId) || isDirty(latest.current.editor)) return;
    onNotice(null);
    showToast({ tone: "info", title: WORKSPACE_COPY[latest.current.language].updatedToast });
  }, [draft.revisionId, onNotice, showToast]);

  useEffect(() => {
    if (!draft.failed) return;
    const text = WORKSPACE_COPY[latest.current.language];
    showToast({ tone: "danger", title: text.draftLoadFailedToast, description: text.draftLoadFailedDescription });
  }, [draft.failed, showToast]);

  // A version that became the draft stops being viewed, so it does not come back when the draft moves on.
  useEffect(() => {
    if (transition === null && editor.viewing?.revisionId === draft.revisionId) dispatch({ type: "view-closed" });
  }, [transition, editor.viewing, draft.revisionId]);

  // Takes the newest draft. The work this editor held is first set aside as a recovery copy, so it is not lost.
  function loadLatest() {
    if (unsaved !== null) recovery.setAside(unsaved);
    setDrafts({});
    setSelectedId(null);
    draft.reload();
    dispatch({ type: "draft-reloaded" });
  }

  function recover(saved: UnsavedEdits) {
    const current = latest.current;
    const target = saved.edited ? saved.snapshot : current.draftSnapshot;
    const present = new Set(target.sections.map((section) => section.id));
    setDrafts(Object.fromEntries(saved.drafts.filter((item) => present.has(item.sectionId)).map((item) => [item.key, item])));
    if (saved.edited) {
      // The edits keep the version they were made on, so saving over a newer draft is still asked about.
      dispatch({ type: "edited", snapshot: saved.snapshot, saved: { revisionId: saved.baseRevisionId, snapshot: current.draftSnapshot } });
    }
    recovery.take();
    const text = WORKSPACE_COPY[current.language];
    showToast({ tone: "success", title: text.recoveredToast, description: text.recoveredDescription });
  }

  // Throws the edits away. The reducer's "saved" only resets the edit to the draft; nothing is written.
  function discardChanges() {
    dispatch({ type: "saved" });
    setDrafts({});
    const text = WORKSPACE_COPY[latest.current.language];
    showToast({ tone: "info", title: text.discardedToast, description: text.discardedDescription });
  }

  // Writes the edits as a new version on top of the given draft. Only a saved version clears the edits.
  async function persistVersion(parentRevId: string, note: string): Promise<Result<StoreRevision>> {
    const current = latest.current;
    const pending = current.editor.edit;
    if (pending === null) return { ok: false, error: { code: "VALIDATION" } };
    const result = await change(async (client) => {
      const saved = await client.saveRevision({
        storeId: store.id,
        parentRevId,
        snapshot: dropMissingProducts(pending.snapshot, current.productIds),
        message: note,
      });
      if (saved.ok) {
        ownMoves.current.add(saved.data.id);
        remember(saved.data);
      }
      return saved;
    });
    if (!result.ok) return result;
    dispatch({ type: "saved" });
    const text = WORKSPACE_COPY[current.language];
    showToast({ tone: "success", title: text.versionSavedToast, description: text.versionSavedDescription });
    return result;
  }

  // The edits name the version they were made on. When the draft has moved since, the gateway answers CONFLICT.
  function saveVersion(note: string): Promise<Result<StoreRevision>> {
    const current = latest.current;
    return persistVersion(current.editor.edit?.baseRevisionId ?? current.draftId, note);
  }

  // After a conflict: reads the newest draft, then saves the same edits on top of it as a new version.
  async function saveOnTop(note: string): Promise<Result<StoreRevision>> {
    const mine = await change((client) => client.getMyStore());
    if (!mine.ok) return mine;
    if (mine.data === null) return { ok: false, error: { code: "NOT_FOUND" } };
    return persistVersion(mine.data.draftRevId, note);
  }

  // Removes a block and everything that pointed at it. Undo brings the block back while nothing else has changed.
  function removeBlock(id: string) {
    const current = latest.current;
    const text = WORKSPACE_COPY[current.language];
    const removed = removeSection(current.snapshot, id, current.productIds, current.language);
    if (!removed.ok) {
      showToast({ tone: "danger", title: text.cannotRemove, description: removed.reason });
      return;
    }
    const before = current.snapshot;
    const draftsBefore = drafts;
    const after = removed.snapshot;
    const removedType = before.sections.find((section) => section.id === id)?.type;
    const label = removedType === undefined ? "" : SECTION_LABELS[current.language][removedType].toLowerCase();
    edit(() => ({ ok: true, snapshot: after }));
    dropDrafts(`${id}.`);
    if (selectedId === id) setSelectedId(null);
    const links = removed.removedLinks;
    // The links that pointed at the block are gone from the menus, so the other links move up.
    for (const section of before.sections) {
      if (section.type !== "Navbar" && section.type !== "Footer") continue;
      const gone = section.props.links.flatMap((link, index) => (link.targetSectionId === id ? [index] : []));
      for (const index of gone.reverse()) removeItemDrafts(`${section.id}.links`, index);
    }
    showToast({
      tone: "info",
      title: text.removedToast(label),
      description: links > 0 ? text.removedLinks(links) : undefined,
      duration: 8000,
      action: {
        label: text.undo,
        onClick: () => {
          if (snapshotKey(latest.current.snapshot) !== snapshotKey(after)) {
            showToast({ tone: "info", title: text.undoUnavailable, description: text.undoChanged });
            return;
          }
          if (!edit(() => ({ ok: true, snapshot: before })).ok) return;
          // The wrong texts of before come back; anything typed elsewhere since stays.
          setDrafts((all) => ({ ...(links > 0 ? withoutKeys(all, (key) => !key.includes(".links.")) : all), ...draftsBefore }));
        },
      },
    });
  }

  const layers = useLayerTools({
    snapshot,
    sectionId: viewing === null ? selectedId : null,
    productIds,
    language,
    locked,
    screen: session.device === "phone" ? "phone" : "wide",
    edit,
    onRefused: (reason) => showToast({ tone: "info", title: LAYERS_COPY[language].cannotChange, description: reason }),
    onRemoved: (sectionId, layerId) => dropDrafts(fieldKey(sectionId, `layers.${layerId}.`)),
    openSettings: () => {
      setLeftTab("sections");
      session.onPaneChange("assistant");
      // The settings are on screen in the next frame.
      window.requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-layer-settings] :is(textarea, input)")?.focus());
    },
  });

  // What is chosen on the preview. The assistant takes "this" for it.
  const chosenSection = viewing === null ? snapshot.sections.find(({ id }) => id === selectedId) : undefined;
  const chosenLayer = layers.tools?.props.layers.find(({ id }) => id === layers.tools?.layerId);
  const chosenName =
    chosenSection === undefined
      ? null
      : [SECTION_LABELS[language][chosenSection.type], ...(chosenLayer === undefined ? [] : [layerName(chosenLayer, language)])].join(" › ");

  // Asks for one change and makes it on whatever the store is when the answer arrives, as one more step of the history.
  async function requestChange(prompt: string) {
    const asked = latest.current;
    if (isBusy(asked.editor)) return;
    dispatch({ type: "change-requested", prompt });
    const focus: EditFocus | undefined = chosenSection && { sectionId: chosenSection.id, ...(chosenLayer && { layerId: chosenLayer.id }) };
    const answer = await gateway.proposeEdits({
      storeId: store.id,
      prompt,
      language: asked.language,
      snapshot: dropMissingProducts(asked.snapshot, asked.productIds),
      ...(focus && { focus }),
    });
    if (!alive.current) return;
    if (!answer.ok) {
      dispatch({ type: "change-failed", prompt, error: answer.error, now: Date.now() });
      return;
    }

    const { edits } = answer.data;
    let reply = answer.data.reply ?? ASSISTANT_COPY[latest.current.language].noAnswer;
    let made: { readonly before: StoreSnapshot; readonly after: StoreSnapshot } | null = null;
    if (edits.length > 0) {
      const { snapshot: before, productIds: ids, language: now } = latest.current;
      const result = edit((current) => applyStoreEdits(dropMissingProducts(current, ids), edits, ids, now));
      if (!result.ok) reply = result.reason;
      else if (snapshotKey(result.snapshot) !== snapshotKey(before)) made = { before, after: result.snapshot };
    }
    if (made !== null) {
      // The wrong texts of a section that changed belong to a form that is no longer the same.
      const { before, after } = made;
      const same = (id: string) => JSON.stringify(before.sections.find((item) => item.id === id)) === JSON.stringify(after.sections.find((item) => item.id === id));
      setDrafts((all) => withoutKeys(all, (key) => same(all[key]?.sectionId ?? "")));
    }
    dispatch({ type: "change-finished", prompt, reply, change: made });
    session.onAnswered({ prompt, changed: made !== null });
  }

  function ask(prompt: string, task: AssistantTask) {
    if (task === "change") void requestChange(prompt);
    else dispatch({ type: "build-requested", prompt, unsaved: invalidCount > 0 });
  }

  // Opens a block from the preview: its form shows, and on a narrow screen the panel comes up. Layers are edited on the
  // preview itself, so there it stays.
  function pickBlock(id: string, layerId: string | null) {
    setSelectedId(id);
    layers.choose(id, layerId);
    setLeftTab("sections");
    if (latest.current.snapshot.sections.find((section) => section.id === id)?.type !== "Composition") session.onPaneChange("assistant");
  }

  // Turns a banner into layers.
  function customize(id: string) {
    const result = edit((current) => customizeSection(current, id, productIds, language));
    if (!result.ok) {
      showToast({ tone: "danger", title: MANUAL_EDITS_COPY[language].notAllowed, description: result.reason });
      return;
    }
    dropDrafts(`${id}.`);
    // On a phone the store is shown as on a phone, where layers only change their order, and the panel covers it.
    if (window.matchMedia?.(NARROW_QUERY).matches !== true) return;
    if (session.device === "phone") session.onDeviceChange("tablet");
    session.onPaneChange("preview");
    window.requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-layer-bar]")?.focus());
  }

  // Store name changed in Store settings: offer to use it in the Navbar, as a normal edit.
  function offerNavbarName(name: string) {
    const navbar = latest.current.snapshot.sections.find((section) => section.type === "Navbar");
    if (navbar?.type !== "Navbar" || navbar.props.storeName === name) return;
    const text = WORKSPACE_COPY[latest.current.language];
    showToast({
      tone: "info",
      title: text.nameSavedToast,
      description: text.useNameQuestion,
      duration: 10000,
      action: {
        label: text.useInHeader,
        onClick: () => {
          const result = edit((current) => setNavbarName(current, name, latest.current.productIds, latest.current.language));
          if (result.ok) clearDraft(fieldKey(navbar.id, "storeName"));
          else showToast({ tone: "danger", title: text.headerNotChanged, description: result.reason });
        },
      },
    });
  }

  const rows = useMemo(
    () =>
      buildVersionRows({
        revisions: draft.revisions,
        draftRevId: draft.revisionId,
        publishedRevId: store.publishedRevId,
        productIds: products.map((product) => product.id),
        language,
      }),
    [draft.revisions, draft.revisionId, store.publishedRevId, products, language],
  );
  const rowsRef = useRef(rows);
  useEffect(() => {
    rowsRef.current = rows;
  });

  // A restore runs once: the reducer holds the request, this effect sends it. Read the draft back afterwards.
  useEffect(() => {
    if (transition === null) restoreFlight.current = false;
  }, [transition]);

  const undoRestore = useCallback(
    (request: RestoreRequest) => {
      const current = latest.current;
      const text = WORKSPACE_COPY[current.language];
      if (current.store.draftRevId !== request.revisionId) {
        showToast({ tone: "info", title: text.undoUnavailable, description: text.undoDraftChanged });
        return;
      }
      if (isBusy(current.editor)) {
        showToast({ tone: "info", title: text.undoUnavailable, description: text.undoBusy });
        return;
      }
      dispatch({
        type: "restore-requested",
        request: { revisionId: request.previousId, previousId: request.revisionId, undoable: false },
        unsaved: unsavedFields.current,
      });
    },
    [showToast],
  );

  useEffect(() => {
    if (transition?.kind !== "restoring" || restoreFlight.current) return;
    restoreFlight.current = true;
    const { request } = transition;
    void change(async (client) => {
      const result = await client.restoreRevision({ storeId: store.id, revisionId: request.revisionId });
      if (result.ok) ownMoves.current.add(request.revisionId);
      return result;
    }).then((result) => {
      if (!alive.current) return;
      const lang = latest.current.language;
      if (!result.ok) {
        const failure = describeError(result.error, lang);
        dispatch({ type: "transition-failed" });
        showToast({ tone: "danger", title: failure.title, description: failure.action });
        return;
      }
      dispatch({ type: "restore-finished" });
      setDrafts({});
      setSelectedId(null);
      onNotice(null);
      const time = rowsRef.current.find((row) => row.id === request.revisionId)?.time;
      const text = WORKSPACE_COPY[lang];
      if (restoreToast.current !== null) dismissToast(restoreToast.current);
      restoreToast.current = showToast({
        tone: "success",
        title: time === undefined ? text.restoredToast : text.restoredFrom(exactDate(time, lang)),
        description: text.restoreNote,
        duration: 8000,
        action: request.undoable ? { label: text.undo, onClick: () => undoRestore(request) } : undefined,
      });
    });
  }, [transition, change, store.id, showToast, dismissToast, onNotice, undoRestore]);

  function requestRestore(row: VersionRow) {
    if (row.isDraft || row.snapshot === null) return;
    session.onNotice(null);
    dispatch({
      type: "restore-requested",
      request: { revisionId: row.id, previousId: latest.current.draftId, undoable: true },
      unsaved: invalidCount > 0,
    });
  }

  // Viewing an earlier version leaves the unsaved changes where they are, but the user is asked first.
  function selectVersion(row: VersionRow) {
    if (!row.isDraft && dirty) {
      setPendingView(row);
      return;
    }
    openVersion(row);
  }

  function openVersion(row: VersionRow) {
    // The notice about the last build describes the draft, so it does not stay over an earlier version.
    session.onNotice(null);
    if (row.isDraft) {
      dispatch({ type: "view-closed" });
    } else {
      dispatch({ type: "view-opened", revisionId: row.id, snapshot: row.snapshot });
    }
    // A narrow screen shows one pane at a time, so the chosen version has to come up in the preview.
    if (typeof window !== "undefined" && window.matchMedia(NARROW_QUERY).matches) session.onPaneChange("preview");
  }

  // Saves unsaved changes first, then publishes the draft. A second call while one runs is refused.
  async function publishDraft(whatsappPhone?: string | null): Promise<PublishResult> {
    if (publishing.current) return { kind: "busy" };
    // The preview shows the last valid text, which is not what the user has typed.
    if (invalidCount > 0) return { kind: "invalid-fields" };
    publishing.current = true;
    dispatch({ type: "publish-started" });
    try {
      const current = latest.current;
      let revisionId = current.draftId;
      const edit = current.editor.edit;
      const savedFirst = edit !== null;
      if (edit !== null) {
        const saved = await change(async (client) => {
          const result = await client.saveRevision({
            storeId: store.id,
            parentRevId: edit.baseRevisionId,
            snapshot: dropMissingProducts(edit.snapshot, products.map((product) => product.id)),
            message: WORKSPACE_COPY[current.language].savedBeforePublishing,
          });
          if (result.ok) {
            ownMoves.current.add(result.data.id);
            remember(result.data);
          }
          return result;
        });
        if (!saved.ok) return { kind: "save-failed", error: saved.error };
        dispatch({ type: "saved" });
        revisionId = saved.data.id;
      }
      const outcome = await publishStore(change, { storeId: store.id, revisionId, whatsappPhone });
      return outcome.kind === "published" ? { ...outcome, savedFirst } : outcome;
    } finally {
      publishing.current = false;
      if (alive.current) dispatch({ type: "publish-finished" });
    }
  }

  async function saveSettings(changes: StoreSettingsChanges): Promise<Result<Store>> {
    const result = await change((client) => client.updateStoreSettings({ storeId: store.id, ...changes }));
    const name = changes.name;
    if (result.ok && name !== undefined && name !== store.name) offerNavbarName(name);
    return result;
  }

  // Imports the supplier catalogue into the store, then shows the products it holds now.
  function importCatalogue() {
    void importer.run(store.id).then((result) => {
      if (!alive.current) return;
      const text = WORKSPACE_COPY[latest.current.language];
      if (result.ok) {
        draft.reload();
        toast.show({ tone: "success", title: text.catalogueImported, description: text.catalogueImportedDescription });
        return;
      }
      const failure = describeError(result.error, latest.current.language);
      toast.show({ tone: "danger", title: failure.title, description: failure.action });
    });
  }

  // Choosing the Sections tab while it is already shown closes an open block form and returns to the list.
  function chooseLeftTab(tab: LeftTab) {
    if (tab === "sections" && leftTab === "sections") setSelectedId(null);
    setLeftTab(tab);
  }

  function showView(view: EditorView) {
    const sectionsShown = session.pane !== "preview" && leftTab === "sections";
    if (view === "sections" && sectionsShown) setSelectedId(null);
    if (view !== "preview") setLeftTab(view);
    session.onPaneChange(view === "preview" ? "preview" : "assistant");
  }

  // The buttons that saved or discarded are gone with the changes, so focus moves to the title.
  function focusTitle() {
    window.requestAnimationFrame(() => document.getElementById("builder-title")?.focus({ preventScroll: true }));
  }

  // A field with wrong text is unsaved work too, even though the snapshot does not hold it.
  const status = invalidCount > 0 ? "unsaved" : draftStatus(editor, draft.revisionId, store.publishedRevId);
  const generating = operation.kind === "generating";
  const working = isAssistantBusy(operation);
  const defaultNote = useMemo(() => summarizeChange(draftSnapshot, snapshot, language), [draftSnapshot, snapshot, language]);
  const saveBlocker = invalidCount > 0 ? copy.fixFirst : locked ? MANUAL_EDITS_COPY[language].waitForChange : null;
  // What the notice says about the last request, in the language of the screen. A change that was undone, or that has others
  // on top of it, has nothing to say.
  const { answer } = editor;
  const answerShown = answer?.change != null && snapshotKey(answer.change.after) === snapshotKey(snapshot);
  const noticeText =
    session.notice === null
      ? null
      : session.notice.kind === "changed"
        ? answerShown
          ? answer.reply
          : null
        : session.notice.kind === "fallback"
          ? copy.fallbackNotice
          : copy.builtNotice(summaryText(session.notice.summary, language));
  const free = !locked && viewing === null;
  const steps: EditSteps = {
    undo: free && (invalidCount > 0 || canUndo(history, snapshot)) ? () => travel(undo) : null,
    redo: free && invalidCount === 0 && canRedo(history, snapshot) ? () => travel(redo) : null,
  };
  useUndoKeys(steps);
  // Kept while they do not change, so the preview is not drawn again for them.
  const publicStore = useMemo(() => toPublicStore(store), [store]);
  // Like the public store, the preview leaves out products without a price.
  const publicProducts = useMemo(() => products.filter((product) => product.price > 0).map(toPublicProduct), [products]);
  const viewingRow = viewing === null ? undefined : rows.find((row) => row.id === viewing.revisionId);
  const confirm = editor.confirming;
  const restoring = transition?.kind === "restoring";
  // A version that did not pass the checks of this page is not a result, although the gateway kept it.
  const refused = editor.operation.kind === "failed" && editor.operation.failure.kind === "invalid-output";
  const outcome = generating || editor.outcome?.revisionId === draft.revisionId ? editor.outcome : refused ? null : buildOf(draft.revision);

  // The template that every store starts with, untouched.
  const fresh = draft.revision?.parentRevId === null && editor.edit === null && editor.answer === null;

  const publish = (
    <div className="flex flex-wrap items-center justify-end gap-2 max-[359px]:gap-1">
      <SaveVersion
        dirty={dirty}
        blocker={saveBlocker}
        defaultNote={defaultNote}
        busy={locked}
        onSave={saveVersion}
        onSaveOnTop={saveOnTop}
        onLoadLatest={loadLatest}
        onDiscard={discardChanges}
        onSettled={focusTitle}
      />
      <PublishControl
        store={{ ...store, draftRevId: draft.revisionId }}
        status={bar.status[status]}
        dirty={isDirty(editor)}
        busy={working || transition !== null}
        viewingOlder={viewing !== null}
        onPublish={publishDraft}
        onSaveSettings={saveSettings}
      />
    </div>
  );

  return (
    <section aria-labelledby="builder-title" className="flex min-h-0 flex-1 flex-col">
      <TopBar
        status={status}
        device={session.device}
        onDeviceChange={session.onDeviceChange}
        previewShown={session.pane === "preview"}
        steps={steps}
        publish={publish}
      />

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className={`flex min-h-0 flex-col border-border bg-surface lg:border-r ${session.pane === "assistant" ? "" : "max-lg:hidden"}`}>
          <Tabs
            label={bar.panels}
            items={LEFT_TABS.map((value) => ({ value, label: bar.views[value] }))}
            value={leftTab}
            onValueChange={(value) => chooseLeftTab(value as LeftTab)}
            className="flex min-h-0 flex-1 flex-col"
            // Four Spanish words have to fit in the 360 px of the panel.
            tabClassName="px-2.5 text-sm"
            // A narrow screen switches panels from the bottom bar instead.
            listClassName="max-lg:hidden"
          >
            <TabPanel value="assistant" flush className="flex min-h-0 flex-1 flex-col">
              <AssistantPanel
                className="min-h-0 flex-1"
                box={session.box}
                operation={operation}
                outcome={outcome}
                answer={answer}
                fresh={fresh}
                chosen={chosenName}
                history={session.history}
                products={products}
                currency={store.currency}
                snapshot={snapshot}
                importing={importer.pending}
                onImport={importCatalogue}
                onSubmit={ask}
                onUndo={steps.undo}
                blocked={transition !== null}
                onLoadLatest={loadLatest}
                changedElsewhere={changedElsewhere(editor, draft.revisionId, keptRevisionId)}
                onKeepChanges={() => setKeptRevisionId(draft.revisionId)}
              />
            </TabPanel>
            <TabPanel value="sections" flush className="flex min-h-0 flex-1 flex-col">
              <SectionsPanel
                snapshot={snapshot}
                products={products}
                currency={store.currency}
                drafts={drafts}
                setDraft={setDraft}
                clearDraft={clearDraft}
                removeItemDrafts={removeItemDrafts}
                edit={edit}
                locked={locked}
                selectedId={viewing === null ? selectedId : null}
                onSelect={setSelectedId}
                onRemove={removeBlock}
                layers={layers.tools}
                onCustomize={customize}
              />
            </TabPanel>
            <TabPanel value="design" flush className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <DesignPanel snapshot={snapshot} locked={locked} edit={edit} productIds={productIds} />
              </div>
            </TabPanel>
            <TabPanel value="versions" flush className="flex min-h-0 flex-1 flex-col">
              <VersionsPanel
                rows={rows}
                error={undefined}
                onRetry={draft.reload}
                viewingId={viewing?.revisionId ?? null}
                onSelect={selectVersion}
              />
            </TabPanel>
          </Tabs>
        </div>
        <PreviewPane
          className={session.pane === "preview" ? "" : "max-lg:hidden"}
          snapshot={viewing === null ? snapshot : viewing.snapshot}
          store={publicStore}
          products={publicProducts}
          device={session.device}
          busy={generating ? PREVIEW_COPY[language].building : restoring && viewing === null ? PREVIEW_COPY[language].restoring : null}
          revealKey={viewing !== null ? `view:${viewing.revisionId}` : outcome === null || outcome.sequence === 0 ? undefined : String(outcome.sequence)}
          selectedId={viewing === null ? selectedId : null}
          onPick={viewing === null && !locked ? pickBlock : undefined}
          layers={layers.tools}
          notice={noticeText}
          onSeeResult={() => showView("assistant")}
          pane={session.pane}
          version={`${viewing?.revisionId ?? draft.revisionId}:${editor.edit === null ? "saved" : "edited"}`}
          viewingBar={
            viewing === null ? null : (
              <ViewingBar
                row={viewingRow}
                restoring={restoring}
                waiting={working || transition?.kind === "publishing"}
                onRestore={() => {
                  if (viewingRow !== undefined) requestRestore(viewingRow);
                }}
                onBack={() => dispatch({ type: "view-closed" })}
              />
            )
          }
        />
      </div>

      <EditorNav view={session.pane === "preview" ? "preview" : leftTab} onViewChange={showView} />

      <RecoveryDialog
        record={recovery.pending}
        draftMoved={recovery.pending !== null && recovery.pending.edits.baseRevisionId !== draft.revisionId}
        onRecover={() => {
          if (recovery.pending !== null) recover(recovery.pending.edits);
        }}
        onDiscard={recovery.discard}
      />

      <ConfirmDialog
        open={confirm !== null}
        title={copy.replaceTitle}
        description={confirm?.kind === "restore" ? copy.restoreReplaceText : copy.buildReplaceText}
        confirmLabel={confirm?.kind === "restore" ? copy.restoreAndReplace : copy.buildAndReplace}
        cancelLabel={copy.keepEditing}
        tone="danger"
        onConfirm={() => dispatch(confirm?.kind === "restore" ? { type: "restore-confirmed" } : { type: "build-confirmed" })}
        onCancel={() => dispatch({ type: "confirm-cancelled" })}
      />

      <ConfirmDialog
        open={pendingView !== null}
        title={copy.viewTitle}
        description={copy.viewText}
        confirmLabel={copy.viewVersion}
        cancelLabel={copy.keepEditing}
        onConfirm={() => {
          const row = pendingView;
          setPendingView(null);
          if (row !== null) openVersion(row);
        }}
        onCancel={() => setPendingView(null)}
      />

      <ConfirmDialog
        open={leaveQuestion.asking}
        title={copy.leaveTitle}
        description={leaveQuestion.warning ?? copy.leaveText}
        confirmLabel={copy.leave}
        cancelLabel={copy.stay}
        tone="danger"
        onConfirm={leaveQuestion.leave}
        onCancel={leaveQuestion.stay}
      />

      <p role="status" aria-live="polite" className="sr-only">
        {noticeText ?? ""}
      </p>
    </section>
  );
}

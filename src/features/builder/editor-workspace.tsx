"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  toPublicProduct,
  validateSnapshot,
  type GenerationResult,
  type Result,
  type Store,
  type StoreRevision,
  type StoreSnapshot,
  type StorefrontGateway,
} from "@/contract";
import { ConfirmDialog, TabPanel, Tabs, useToast } from "@/components/ui";
import { BLOCK_REGISTRY } from "@/features/blocks/block-registry";
import { describeError } from "@/config/errors";
import { useGatewayAction } from "@/features/gateway/hooks";
import { useGateway } from "@/features/gateway/gateway-context";
import { dropMissingProducts } from "@/features/blocks/stored-snapshot";
import { useCurrentStore } from "@/features/shell/current-store";
import { PublishControl, type StoreSettingsChanges } from "@/features/versions/publish-control";
import { publishStore, type PublishResult } from "@/features/versions/publish-flow";
import { buildVersionRows, type VersionRow } from "@/features/versions/revision-rows";
import { exactDate } from "@/features/versions/relative-time";
import { ViewingBar } from "@/features/versions/version-viewing-bar";
import { VersionsPanel } from "@/features/versions/versions-panel";
import { changedElsewhere, createEditorState, draftStatus, editorReducer, isDirty, snapshotKey, type RestoreRequest } from "./editor-state";
import { removeSection, setNavbarName, summarizeChange, type EditResult } from "./manual-edits";
import { SectionsPanel } from "./sections-panel";
import { DesignPanel } from "./design-panel";
import { SaveVersion } from "./save-version";
import type { UnsavedEdits } from "./unsaved-store";
import { useUnsavedRecovery } from "./use-unsaved-recovery";
import { useLeaveGuard } from "./use-leave-guard";
import { RecoveryDialog } from "./recovery-dialog";
import { EditorNav, type EditorView } from "./editor-nav";
import { fieldKey, removeListDrafts, type InvalidDraft } from "./field-rules";
import { toPublicStore, type Workspace } from "./load-draft";
import { writePromptDraft } from "./prompt-draft";
import { runningBuild, startBuild } from "./running-build";
import { useDraft } from "./use-draft";
import { AssistantPanel } from "./assistant-panel";
import { PreviewPane } from "./preview-pane";
import { STATUS_COPY, TopBar } from "./top-bar";

export type DeviceChoice = "phone" | "desktop";
export type PaneChoice = "assistant" | "preview";
export type LeftTab = "assistant" | "sections" | "design" | "versions";

export interface WorkspaceSession {
  readonly prompt: string;
  readonly onPromptChange: (text: string) => void;
  readonly history: readonly string[];
  readonly onBuilt: (built: { readonly prompt: string; readonly usedFallback: boolean; readonly summary: string }) => void;
  readonly device: DeviceChoice;
  readonly onDeviceChange: (device: DeviceChoice) => void;
  readonly pane: PaneChoice;
  readonly onPaneChange: (pane: PaneChoice) => void;
  readonly notice: string | null;
  readonly onNotice: (notice: string | null) => void;
}

export type LoadedWorkspace = Workspace & { readonly snapshot: StoreSnapshot };

const LEFT_TABS = [
  { value: "assistant", label: "Assistant" },
  { value: "sections", label: "Sections" },
  { value: "design", label: "Design" },
  { value: "versions", label: "Versions" },
] as const;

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
  const gateway = useGateway();
  const [editor, dispatch] = useReducer(editorReducer, workspace, (loaded) => {
    const fresh = createEditorState(loaded);
    // A build started before the user left this page is still running: the editor comes back to it.
    const running = runningBuild(gateway, store.id);
    return running === undefined
      ? fresh
      : { ...fresh, operation: { kind: "generating" as const, prompt: running.prompt, startedAt: running.startedAt } };
  });
  const [leftTab, setLeftTab] = useState<LeftTab>("assistant");
  const alive = useRef(true);
  const inFlight = useRef(false);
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
  // A version the user asked to view while there are unsaved changes.
  const [pendingView, setPendingView] = useState<VersionRow | null>(null);

  // The newest store, draft and editor, for handlers that run after an await.
  const latest = useRef({ store, editor, draftId: draft.revisionId, snapshot, draftSnapshot, productIds });
  useEffect(() => {
    latest.current = { store, editor, draftId: draft.revisionId, snapshot, draftSnapshot, productIds };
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
      return { ok: false, reason: "Wait for the current change to finish." };
    }
    const result = compute(current.snapshot);
    if (!result.ok) return result;
    if (current.editor.viewing !== null) dispatch({ type: "view-closed" });
    dispatch({ type: "edited", snapshot: result.snapshot, saved: { revisionId: current.draftId, snapshot: current.draftSnapshot } });
    return result;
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
  // running for this store. A second start while one is running is ignored.
  useEffect(() => {
    if (operation.kind !== "generating" || inFlight.current) return;
    inFlight.current = true;
    const { prompt } = operation;
    const productIds = products.map((product) => product.id);

    const build =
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
      inFlight.current = false;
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
      if (!result.ok || !accepted) {
        showToast({ tone: "danger", title: "Your store could not be built", description: "Your request is still in the builder. Try again from there." });
        return;
      }
      if (!result.data.usedFallback) writePromptDraft(store.id, "");
      showToast({ tone: "success", title: "Your new store is ready", description: "Open the builder to see it in the preview." });
    }
  }, [operation, baseRevisionId, change, gateway, store.id, products, remember, onBuilt, showToast]);

  // The draft moved in another tab, or while this page was away: the screen already shows it, so say so.
  const announced = useRef(draft.revisionId);
  useEffect(() => {
    if (announced.current === draft.revisionId) return;
    announced.current = draft.revisionId;
    if (ownMoves.current.delete(draft.revisionId) || isDirty(latest.current.editor)) return;
    onNotice(null);
    showToast({ tone: "info", title: "Updated to the latest version of your store" });
  }, [draft.revisionId, onNotice, showToast]);

  useEffect(() => {
    if (!draft.failed) return;
    showToast({ tone: "danger", title: "The latest version could not be loaded", description: "Reload the page to see it." });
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
    showToast({ tone: "success", title: "Unsaved changes recovered", description: "Check the preview, then save a version." });
  }

  // Throws the edits away. The reducer's "saved" only resets the edit to the draft; nothing is written.
  function discardChanges() {
    dispatch({ type: "saved" });
    setDrafts({});
    showToast({ tone: "info", title: "Changes discarded", description: "The store is back to the last saved version." });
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
    showToast({ tone: "success", title: "Version saved", description: "It is in the Versions list. Publish it when you are ready." });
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
    const removed = removeSection(current.snapshot, id, current.productIds);
    if (!removed.ok) {
      showToast({ tone: "danger", title: "This block cannot be removed", description: removed.reason });
      return;
    }
    const before = current.snapshot;
    const draftsBefore = drafts;
    const after = removed.snapshot;
    const removedType = before.sections.find((section) => section.id === id)?.type;
    const label = removedType === undefined ? "block" : BLOCK_REGISTRY[removedType].label.toLowerCase();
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
      title: `Removed ${label}`,
      description: links > 0 ? `${links} ${links === 1 ? "link" : "links"} to it ${links === 1 ? "was" : "were"} removed from the menu.` : undefined,
      duration: 8000,
      action: {
        label: "Undo",
        onClick: () => {
          if (snapshotKey(latest.current.snapshot) !== snapshotKey(after)) {
            showToast({ tone: "info", title: "Undo is not available", description: "The store changed after the removal." });
            return;
          }
          if (!edit(() => ({ ok: true, snapshot: before })).ok) return;
          // The wrong texts of before come back; anything typed elsewhere since stays.
          setDrafts((all) => ({ ...(links > 0 ? withoutKeys(all, (key) => !key.includes(".links.")) : all), ...draftsBefore }));
        },
      },
    });
  }

  // Opens a block from the preview: its form shows, and on a narrow screen the panel comes up.
  function pickBlock(id: string) {
    setSelectedId(id);
    setLeftTab("sections");
    session.onPaneChange("assistant");
  }

  // Store name changed in Store settings: offer to use it in the Navbar, as a normal edit.
  function offerNavbarName(name: string) {
    const navbar = latest.current.snapshot.sections.find((section) => section.type === "Navbar");
    if (navbar?.type !== "Navbar" || navbar.props.storeName === name) return;
    showToast({
      tone: "info",
      title: "Store name saved",
      description: "Use the new name in the Navbar too?",
      duration: 10000,
      action: {
        label: "Use in the Navbar",
        onClick: () => {
          const result = edit((current) => setNavbarName(current, name, latest.current.productIds));
          if (result.ok) clearDraft(fieldKey(navbar.id, "storeName"));
          else showToast({ tone: "danger", title: "The Navbar was not changed", description: result.reason });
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
      }),
    [draft.revisions, draft.revisionId, store.publishedRevId, products],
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
      if (current.store.draftRevId !== request.revisionId) {
        showToast({ tone: "info", title: "Undo is not available", description: "The draft changed after the restore." });
        return;
      }
      if (current.editor.operation.kind === "generating" || current.editor.transition !== null) {
        showToast({ tone: "info", title: "Undo is not available", description: "Another change is running. Restore from the list when it ends." });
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
      if (!result.ok) {
        const copy = describeError(result.error);
        dispatch({ type: "transition-failed" });
        showToast({ tone: "danger", title: copy.title, description: copy.action });
        return;
      }
      dispatch({ type: "restore-finished" });
      setDrafts({});
      setSelectedId(null);
      onNotice(null);
      const time = rowsRef.current.find((row) => row.id === request.revisionId)?.time;
      if (restoreToast.current !== null) dismissToast(restoreToast.current);
      restoreToast.current = showToast({
        tone: "success",
        title: time === undefined ? "Version restored" : `Restored the version from ${exactDate(time)}`,
        description: "Restoring changes the design, not the product prices.",
        duration: 8000,
        action: request.undoable ? { label: "Undo", onClick: () => undoRestore(request) } : undefined,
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
            message: "Saved before publishing",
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
      if (result.ok) {
        draft.reload();
        toast.show({ tone: "success", title: "Supplier catalogue imported", description: "Your products are ready to choose from." });
        return;
      }
      const copy = describeError(result.error);
      toast.show({ tone: "danger", title: copy.title, description: copy.action });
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
  const defaultNote = summarizeChange(draftSnapshot, snapshot);
  const saveBlocker = invalidCount > 0 ? "Fix the highlighted fields first." : locked ? "Wait for the current change to finish." : null;
  const publicStore = toPublicStore(store);
  const viewingRow = viewing === null ? undefined : rows.find((row) => row.id === viewing.revisionId);
  const confirm = editor.confirming;
  const restoring = transition?.kind === "restoring";
  const outcome = generating || editor.outcome?.revisionId === draft.revisionId ? editor.outcome : null;

  const publish = (
    <div className="flex flex-wrap items-center justify-end gap-2">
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
        status={STATUS_COPY[status].label}
        dirty={isDirty(editor)}
        busy={generating || transition !== null}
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
        publish={publish}
      />

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className={`flex min-h-0 flex-col border-border bg-surface lg:border-r ${session.pane === "assistant" ? "" : "max-lg:hidden"}`}>
          <Tabs
            label="Editor panels"
            items={LEFT_TABS}
            value={leftTab}
            onValueChange={(value) => chooseLeftTab(value as LeftTab)}
            className="flex min-h-0 flex-1 flex-col"
            tabClassName="px-2.5 text-sm sm:px-3"
            // A narrow screen switches panels from the bottom bar instead.
            listClassName="max-lg:hidden"
          >
            <TabPanel value="assistant" flush className="flex min-h-0 flex-1 flex-col">
              <AssistantPanel
                className="min-h-0 flex-1"
                prompt={session.prompt}
                onPromptChange={session.onPromptChange}
                operation={operation}
                outcome={outcome}
                history={session.history}
                products={products}
                currency={store.currency}
                snapshot={snapshot}
                importing={importer.pending}
                onImport={importCatalogue}
                onSubmit={(text) => dispatch({ type: "build-requested", prompt: text, unsaved: invalidCount > 0 })}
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
          // Like the public store, the preview leaves out products without a price.
          products={products.filter((product) => product.price > 0).map(toPublicProduct)}
          device={session.device}
          busy={generating ? "Building" : restoring && viewing === null ? "Restoring" : null}
          revealKey={viewing !== null ? `view:${viewing.revisionId}` : outcome === null ? undefined : String(outcome.sequence)}
          selectedId={viewing === null ? selectedId : null}
          onPick={viewing === null && !locked ? pickBlock : undefined}
          notice={session.notice}
          onSeeResult={() => showView("assistant")}
          pane={session.pane}
          viewingBar={
            viewing === null ? null : (
              <ViewingBar
                row={viewingRow}
                restoring={restoring}
                waiting={generating || transition?.kind === "publishing"}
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
        title="Replace your unsaved changes?"
        description={
          confirm?.kind === "restore"
            ? "Restoring this version replaces the changes you have not saved. Keep editing keeps them."
            : "Building a new store replaces the changes you have not saved. Keep editing keeps them."
        }
        confirmLabel={confirm?.kind === "restore" ? "Restore and replace" : "Build and replace"}
        cancelLabel="Keep editing"
        tone="danger"
        onConfirm={() => dispatch(confirm?.kind === "restore" ? { type: "restore-confirmed" } : { type: "build-confirmed" })}
        onCancel={() => dispatch({ type: "confirm-cancelled" })}
      />

      <ConfirmDialog
        open={pendingView !== null}
        title="View another version?"
        description="Your unsaved changes stay as they are. Viewing a version does not change the draft."
        confirmLabel="View version"
        cancelLabel="Keep editing"
        onConfirm={() => {
          const row = pendingView;
          setPendingView(null);
          if (row !== null) openVersion(row);
        }}
        onCancel={() => setPendingView(null)}
      />

      <ConfirmDialog
        open={leaveQuestion.asking}
        title="Leave with unsaved changes?"
        description={leaveQuestion.warning ?? "Your edits stay in this browser, and you can recover them when you come back. Save a version to keep them in the history."}
        confirmLabel="Leave"
        cancelLabel="Stay"
        tone="danger"
        onConfirm={leaveQuestion.leave}
        onCancel={leaveQuestion.stay}
      />

      <p role="status" aria-live="polite" className="sr-only">
        {session.notice ?? ""}
      </p>
    </section>
  );
}

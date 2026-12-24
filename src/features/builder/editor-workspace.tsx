"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  toPublicProduct,
  validateSnapshot,
  type Result,
  type Store,
  type StoreSnapshot,
  type StorefrontGateway,
} from "@/contract";
import { ConfirmDialog, TabPanel, Tabs, useToast } from "@/components/ui";
import { describeError } from "@/config/errors";
import { useGatewayAction } from "@/features/gateway/hooks";
import { dropMissingProducts } from "@/features/blocks/stored-snapshot";
import { useCurrentStore } from "@/features/shell/current-store";
import { PublishControl, type StoreSettingsChanges } from "@/features/versions/publish-control";
import { publishStore, type PublishResult } from "@/features/versions/publish-flow";
import { buildVersionRows, type VersionRow } from "@/features/versions/revision-rows";
import { exactDate } from "@/features/versions/relative-time";
import { ViewingBar } from "@/features/versions/version-viewing-bar";
import { VersionsPanel } from "@/features/versions/versions-panel";
import { changedElsewhere, createEditorState, draftStatus, editorReducer, isDirty, type RestoreRequest } from "./editor-state";
import { toPublicStore, type Workspace } from "./load-draft";
import { useDraft } from "./use-draft";
import { AssistantPanel } from "./assistant-panel";
import { PreviewPane } from "./preview-pane";
import { STATUS_COPY, TopBar, type EditorView } from "./top-bar";

export type DeviceChoice = "phone" | "desktop";
export type PaneChoice = "assistant" | "preview";
export type LeftTab = "assistant" | "versions";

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
  { value: "versions", label: "Versions" },
] as const;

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
  const [editor, dispatch] = useReducer(editorReducer, workspace, (loaded) => createEditorState(loaded));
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
  const snapshot = editor.edit?.snapshot ?? draft.revision?.snapshot ?? workspace.snapshot;

  // The newest store, draft and editor, for handlers that run after an await.
  const latest = useRef({ store, editor, draftId: draft.revisionId });
  useEffect(() => {
    latest.current = { store, editor, draftId: draft.revisionId };
  });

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

  // The reducer decides when a build starts; this effect only performs the request. A second start while one is
  // running is ignored, and nothing is written once the page has been left.
  useEffect(() => {
    if (operation.kind !== "generating" || inFlight.current) return;
    inFlight.current = true;
    const { prompt } = operation;
    const productIds = products.map((product) => product.id);

    let accepted = false;
    void change(async (client) => {
      const result = await client.generateStore({ storeId: store.id, prompt, baseRevId: baseRevisionId });
      if (!result.ok) return result;
      // The gateway already checked the snapshot; the page checks it again before it is shown.
      const checked = validateSnapshot(result.data.revision.snapshot, productIds);
      if (checked.ok) {
        accepted = true;
        ownMoves.current.add(result.data.revision.id);
        remember({ ...result.data.revision, snapshot: checked.data });
      }
      return result;
    }).then((result) => {
      inFlight.current = false;
      if (!alive.current) return;
      if (!result.ok) {
        dispatch({ type: "build-failed", prompt, failure: { kind: "gateway", error: result.error }, now: Date.now() });
        return;
      }
      if (!accepted) {
        dispatch({ type: "build-failed", prompt, failure: { kind: "invalid-output" }, now: Date.now() });
        return;
      }
      const { revision, usedFallback } = result.data;
      dispatch({ type: "build-succeeded", prompt, revisionId: revision.id, summary: revision.diffSummary, usedFallback });
      onBuilt({ prompt, usedFallback, summary: revision.diffSummary });
    });
  }, [operation, baseRevisionId, change, store.id, products, remember, onBuilt]);

  const { onNotice } = session;
  const showToast = toast.show;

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

  function loadLatest() {
    draft.reload();
    dispatch({ type: "draft-reloaded" });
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
      dispatch({ type: "restore-requested", request: { revisionId: request.previousId, previousId: request.revisionId, undoable: false } });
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
    dispatch({ type: "restore-requested", request: { revisionId: row.id, previousId: latest.current.draftId, undoable: true } });
  }

  function selectVersion(row: VersionRow) {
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
    publishing.current = true;
    dispatch({ type: "publish-started" });
    try {
      const current = latest.current;
      let revisionId = current.draftId;
      const edit = current.editor.edit;
      if (edit !== null) {
        const saved = await change(async (client) => {
          const result = await client.saveRevision({
            storeId: store.id,
            parentRevId: current.store.draftRevId,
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
      return await publishStore(change, { storeId: store.id, revisionId, whatsappPhone });
    } finally {
      publishing.current = false;
      if (alive.current) dispatch({ type: "publish-finished" });
    }
  }

  async function saveSettings(changes: StoreSettingsChanges): Promise<Result<Store>> {
    return change((client) => client.updateStoreSettings({ storeId: store.id, ...changes }));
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

  function showView(view: EditorView) {
    if (view !== "preview") setLeftTab(view);
    session.onPaneChange(view === "preview" ? "preview" : "assistant");
  }

  const status = draftStatus(editor, draft.revisionId, store.publishedRevId);
  const generating = operation.kind === "generating";
  const publicStore = toPublicStore(store);
  const viewingRow = viewing === null ? undefined : rows.find((row) => row.id === viewing.revisionId);
  const confirm = editor.confirming;
  const restoring = transition?.kind === "restoring";
  const outcome = generating || editor.outcome?.revisionId === draft.revisionId ? editor.outcome : null;

  const publish = (
    <PublishControl
      store={{ ...store, draftRevId: draft.revisionId }}
      status={STATUS_COPY[status].label}
      dirty={isDirty(editor)}
      busy={generating || transition !== null}
      viewingOlder={viewing !== null}
      onPublish={publishDraft}
      onSaveSettings={saveSettings}
    />
  );

  return (
    <section aria-labelledby="builder-title" className="flex min-h-0 flex-1 flex-col">
      <TopBar
        status={status}
        device={session.device}
        onDeviceChange={session.onDeviceChange}
        view={session.pane === "preview" ? "preview" : leftTab}
        onViewChange={showView}
        publish={publish}
      />

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className={`flex min-h-0 flex-col border-border bg-surface lg:border-r ${session.pane === "assistant" ? "" : "max-lg:hidden"}`}>
          <Tabs
            label="Editor panels"
            items={LEFT_TABS}
            value={leftTab}
            onValueChange={(value) => setLeftTab(value as LeftTab)}
            className="flex min-h-0 flex-1 flex-col"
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
                onSubmit={(text) => dispatch({ type: "build-requested", prompt: text })}
                blocked={transition !== null}
                onLoadLatest={loadLatest}
                changedElsewhere={changedElsewhere(editor, draft.revisionId, keptRevisionId)}
                onKeepChanges={() => setKeptRevisionId(draft.revisionId)}
              />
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
          notice={session.notice}
          onSeeResult={() => showView("assistant")}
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

      <p role="status" aria-live="polite" className="sr-only">
        {session.notice ?? ""}
      </p>
    </section>
  );
}

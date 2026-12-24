"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { toPublicProduct, validateSnapshot, type Product, type Store, type StoreSnapshot, type StorefrontGateway } from "@/contract";
import { ConfirmDialog, useToast } from "@/components/ui";
import { describeError } from "@/config/errors";
import { settle, useGatewayAction } from "@/features/gateway/hooks";
import { useOutsideChanges } from "@/features/gateway/outside-changes";
import { useGateway } from "@/features/gateway/provider";
import { useCurrentStore } from "@/features/shell/current-store";
import { createEditorState, draftMove, draftStatus, editorReducer } from "./editor-state";
import { loadWorkspace, toPublicStore } from "./load-draft";
import { AssistantPanel } from "./assistant-panel";
import { PreviewPane } from "./preview-pane";
import { TopBar } from "./top-bar";

export type DeviceChoice = "phone" | "desktop";
export type PaneChoice = "assistant" | "preview";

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

export interface LoadedWorkspace {
  readonly revisionId: string;
  readonly snapshot: StoreSnapshot;
  readonly products: Product[];
}

export function EditorWorkspace({
  store,
  workspace,
  session,
}: {
  readonly store: Store;
  readonly workspace: LoadedWorkspace;
  readonly session: WorkspaceSession;
}) {
  const gateway = useGateway();
  const toast = useToast();
  const [editor, dispatch] = useReducer(editorReducer, workspace, (loaded) => createEditorState(loaded.revisionId, loaded.snapshot));
  const [products, setProducts] = useState<Product[]>(workspace.products);
  const alive = useRef(true);
  const inFlight = useRef(false);
  const loading = useRef(false);
  const [keptRevisionId, setKeptRevisionId] = useState<string | null>(null);
  const { change, refresh } = useCurrentStore();
  const importer = useGatewayAction((client: StorefrontGateway, storeId: string) => client.importCatalog(storeId));

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const { operation, baseRevisionId } = editor;
  const onBuilt = session.onBuilt;

  // The reducer decides when a build starts; this effect only performs the request. A second start while one is
  // running is ignored, and nothing is written once the page has been left.
  useEffect(() => {
    if (operation.kind !== "generating" || inFlight.current) return;
    inFlight.current = true;
    const { prompt } = operation;
    const productIds = products.map((product) => product.id);

    void change((client) => client.generateStore({ storeId: store.id, prompt, baseRevId: baseRevisionId })).then((result) => {
      inFlight.current = false;
      if (!alive.current) return;
      if (!result.ok) {
        dispatch({ type: "build-failed", prompt, failure: { kind: "gateway", error: result.error }, now: Date.now() });
        return;
      }
      const { revision, usedFallback } = result.data;
      // The gateway already checked the snapshot; the page checks it again before it is shown.
      const checked = validateSnapshot(revision.snapshot, productIds);
      if (!checked.ok) {
        dispatch({ type: "build-failed", prompt, failure: { kind: "invalid-output" }, now: Date.now(), revisionId: revision.id });
        return;
      }
      dispatch({
        type: "build-succeeded",
        prompt,
        revisionId: revision.id,
        snapshot: checked.data,
        summary: revision.diffSummary,
        usedFallback,
      });
      onBuilt({ prompt, usedFallback, summary: revision.diffSummary });
    });
  }, [operation, baseRevisionId, change, store.id, products, onBuilt]);

  const { onNotice } = session;
  const showToast = toast.show;

  // Takes in the draft the gateway holds now. The typed request, the history and the view stay.
  const loadLatest = useCallback(
    (announce: boolean) => {
      if (loading.current) return;
      loading.current = true;
      void Promise.all([settle(() => loadWorkspace(gateway)), refresh()]).then(([result]) => {
        loading.current = false;
        if (!alive.current) return;
        if (!result.ok || result.data.snapshot === null) {
          const copy = describeError(result.ok ? { code: "NOT_FOUND" } : result.error);
          showToast({ tone: "danger", title: copy.title, description: copy.action });
          return;
        }
        setProducts(result.data.products);
        dispatch({ type: "reset", revisionId: result.data.revisionId, snapshot: result.data.snapshot });
        onNotice(null);
        if (announce) showToast({ tone: "info", title: "Updated to the latest version of your store" });
      });
    },
    [gateway, refresh, showToast, onNotice],
  );

  const move = draftMove(editor, store.draftRevId, keptRevisionId);
  useEffect(() => {
    if (move === "follow") loadLatest(true);
  }, [move, store.draftRevId, loadLatest]);

  // Products can also change elsewhere without the draft moving.
  useOutsideChanges(() => {
    void settle(() => gateway.listProducts(store.id)).then((result) => {
      if (alive.current && result.ok) setProducts(result.data);
    });
  });

  function importCatalogue() {
    void importer.run(store.id).then((result) => {
      if (!alive.current) return;
      if (result.ok) {
        setProducts(result.data);
        toast.show({ tone: "success", title: "Supplier catalogue imported", description: "Your products are ready to choose from." });
        return;
      }
      const copy = describeError(result.error);
      toast.show({ tone: "danger", title: copy.title, description: copy.action });
    });
  }

  const status = draftStatus(editor, store.publishedRevId);
  const generating = operation.kind === "generating";
  const publicStore = toPublicStore(store);

  return (
    <section aria-labelledby="builder-title" className="flex min-h-0 flex-1 flex-col">
      <TopBar
        status={status}
        device={session.device}
        onDeviceChange={session.onDeviceChange}
        pane={session.pane}
        onPaneChange={session.onPaneChange}
      />

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] lg:grid-cols-[360px_minmax(0,1fr)]">
        <AssistantPanel
          className={session.pane === "assistant" ? "" : "max-lg:hidden"}
          prompt={session.prompt}
          onPromptChange={session.onPromptChange}
          operation={operation}
          outcome={editor.outcome}
          history={session.history}
          products={products}
          currency={store.currency}
          snapshot={editor.workingSnapshot}
          importing={importer.pending}
          onImport={importCatalogue}
          onSubmit={(text) => dispatch({ type: "build-requested", prompt: text })}
          onLoadLatest={() => loadLatest(false)}
          changedElsewhere={move === "ask"}
          onKeepChanges={() => setKeptRevisionId(store.draftRevId)}
        />
        <PreviewPane
          className={session.pane === "preview" ? "" : "max-lg:hidden"}
          snapshot={editor.workingSnapshot}
          store={publicStore}
          products={products.map(toPublicProduct)}
          device={session.device}
          dimmed={generating}
          revealKey={editor.outcome === null ? undefined : String(editor.outcome.sequence)}
          notice={session.notice}
          onSeeResult={() => session.onPaneChange("assistant")}
        />
      </div>

      <ConfirmDialog
        open={editor.confirming !== null}
        title="Replace your unsaved changes?"
        description="Building a new store replaces the changes you have not saved. Keep editing keeps them."
        confirmLabel="Build and replace"
        cancelLabel="Keep editing"
        tone="danger"
        onConfirm={() => dispatch({ type: "build-confirmed" })}
        onCancel={() => dispatch({ type: "build-cancelled" })}
      />

      <p role="status" aria-live="polite" className="sr-only">
        {session.notice ?? ""}
      </p>
    </section>
  );
}

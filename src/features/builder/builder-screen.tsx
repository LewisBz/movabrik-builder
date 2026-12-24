"use client";

import { useState } from "react";
import type { Store, StorefrontGateway } from "@/contract";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { useGatewayQuery } from "@/features/gateway/hooks";
import { useCurrentStore } from "@/features/shell/current-store";
import { useCopy } from "@/i18n/language-context";
import { EditorWorkspace, type BuildNotice, type DeviceChoice, type PaneChoice, type WorkspaceSession } from "./editor-workspace";
import { loadWorkspace } from "./load-draft";
import { addToHistory } from "./prompt-rules";
import { readPromptDraft, writePromptDraft } from "./prompt-draft";
import { TOP_BAR_COPY } from "./top-bar-copy";
import { WORKSPACE_COPY } from "./workspace-copy";

export function BuilderScreen() {
  const { store } = useCurrentStore();
  if (store === null) return null;
  return <BuilderWorkspace key={store.id} store={store} />;
}

const WIDE_QUERY = "(min-width: 64rem)";

// Client only: the workspace mounts after the page has loaded, so the window is known.
function startingDevice(): DeviceChoice {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "desktop";
  return window.matchMedia(WIDE_QUERY).matches ? "desktop" : "phone";
}

// Loads the editor once, and owns what outlives a change of draft: the typed request, the session history and
// the view choices. A newer draft is taken in by the editor itself, so nothing here is mounted again.
export function BuilderWorkspace({ store }: { readonly store: Store }) {
  const query = useGatewayQuery(`workspace:${store.id}`, (client: StorefrontGateway) => loadWorkspace(client, store));
  const copy = useCopy(WORKSPACE_COPY);
  const title = useCopy(TOP_BAR_COPY).title;
  const [prompt, setPrompt] = useState(() => readPromptDraft(store.id));
  const [history, setHistory] = useState<readonly string[]>([]);
  // A narrow screen starts on the phone layout, so the store is readable without zooming it down.
  const [device, setDevice] = useState<DeviceChoice>(startingDevice);
  const [pane, setPane] = useState<PaneChoice>("assistant");
  // What happened on the last build. Its words are written when the notice is shown, so a change of language follows it.
  const [notice, setNotice] = useState<BuildNotice | null>(null);

  if (query.status === "loading") {
    return (
      <section aria-labelledby="builder-title" className="flex min-h-0 flex-1 flex-col gap-4">
        <h1 id="builder-title" className="font-display text-2xl font-semibold text-fg">
          {title}
        </h1>
        <div role="status" aria-label={copy.loadingStore} className="flex min-h-0 flex-1 flex-col">
          <Skeleton className="min-h-64 flex-1" />
        </div>
      </section>
    );
  }

  if (query.status === "error") {
    return (
      <section aria-labelledby="builder-title" className="flex flex-col gap-4">
        <h1 id="builder-title" className="font-display text-2xl font-semibold text-fg">
          {title}
        </h1>
        <ErrorState title={copy.draftFailed} text={copy.draftFailedText} onRetry={query.retry} />
      </section>
    );
  }

  const workspace = query.data;
  if (workspace === undefined) return null;

  if (workspace.snapshot === null) {
    return (
      <section aria-labelledby="builder-title" className="flex flex-col gap-4">
        <h1 id="builder-title" className="font-display text-2xl font-semibold text-fg">
          {title}
        </h1>
        <EmptyState title={copy.noDraft} text={copy.noDraftText} />
      </section>
    );
  }

  const session: WorkspaceSession = {
    prompt,
    onPromptChange: (text) => {
      setPrompt(text);
      writePromptDraft(store.id, text);
    },
    history,
    onBuilt: ({ prompt: request, usedFallback, summary }) => {
      setHistory((current) => addToHistory(current, request));
      // A fallback keeps the request in the box, so the user can try again with it.
      if (!usedFallback) {
        setPrompt("");
        writePromptDraft(store.id, "");
      }
      setPane("preview");
      setNotice(usedFallback ? { kind: "fallback" } : { kind: "built", summary });
    },
    device,
    onDeviceChange: setDevice,
    pane,
    onPaneChange: setPane,
    notice,
    onNotice: setNotice,
  };

  return (
    <EditorWorkspace
      store={store}
      workspace={{ ...workspace, snapshot: workspace.snapshot }}
      session={session}
    />
  );
}

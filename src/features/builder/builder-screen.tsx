"use client";

import type { Store } from "@/contract";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { StoreRenderer } from "@/features/blocks/store-renderer";
import { useGatewayQuery } from "@/features/gateway/hooks";
import { useCurrentStore } from "@/features/shell/current-store";
import { loadDraft, toPublicStore } from "./load-draft";

export function BuilderScreen() {
  const { store } = useCurrentStore();
  if (store === null) return null;
  return <DraftPreview store={store} />;
}

function DraftPreview({ store }: { readonly store: Store }) {
  const query = useGatewayQuery(`draft:${store.id}:${store.draftRevId}`, (gateway) => loadDraft(gateway, store));
  const draft = query.data;

  return (
    <section aria-labelledby="builder-title" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 id="builder-title" className="font-display text-3xl font-semibold text-fg">
          Builder
        </h1>
        <p className="text-fg-muted">Draft of {store.name}</p>
      </div>

      {query.status === "loading" ? (
        <div role="status" aria-label="Loading the draft">
          <Skeleton className="aspect-[4/3] w-full" />
        </div>
      ) : null}

      {query.status === "error" ? (
        <ErrorState
          title="The draft could not be loaded"
          text="Check your connection, then try again."
          onRetry={query.retry}
        />
      ) : null}

      {query.status === "success" && draft !== undefined && draft.snapshot === null ? (
        <EmptyState
          title="This store has no draft yet"
          text="A draft is written from a description of what you sell."
        />
      ) : null}

      {query.status === "success" && draft !== undefined && draft.snapshot !== null ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-fg-muted">
            This is a preview of the draft. Its links and buttons do not work here.
          </p>
          <div className="overflow-hidden rounded-card border border-border bg-surface">
            <StoreRenderer
              snapshot={draft.snapshot}
              store={toPublicStore(store)}
              products={draft.products}
              mode="preview"
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}

"use client";

import { useState } from "react";
import type { Product, Store, StoreRevision, StorefrontGateway } from "@/contract";
import { useGatewayQuery } from "@/features/gateway/hooks";
import { useOutsideChanges } from "@/features/gateway/outside-changes";
import { loadHistory, type History } from "./load-draft";

export interface DraftView {
  // The draft on screen. It is the pointer of the store as soon as that version is at hand, and until then the
  // previous one, so the preview, the badges, the status and the publish control always speak of the same version.
  readonly revisionId: string;
  readonly revision: StoreRevision | undefined;
  readonly revisions: readonly StoreRevision[];
  readonly products: readonly Product[];
  // The version the store points at could not be read.
  readonly failed: boolean;
  readonly reload: () => void;
  // Keeps a version this editor has just written, so it can be shown before the history is read again.
  readonly remember: (revision: StoreRevision) => void;
}

// The only source of the draft: the pointer of the store, resolved against the versions read from the gateway.
export function useDraft(store: Store, initial: History & { readonly revisionId: string }): DraftView {
  const key = `history:${store.id}:${store.draftRevId}:${store.publishedRevId ?? "none"}`;
  // The editor has just loaded this history, unless the pointer moved in the meantime.
  const known: History | undefined = initial.revisionId === store.draftRevId ? initial : undefined;
  const query = useGatewayQuery(key, (client: StorefrontGateway) => loadHistory(client, store.id), known);
  // While the next answer loads, the previous one stays.
  const [history, setHistory] = useState<History>(initial);
  if (query.data !== undefined && query.data !== history) setHistory(query.data);
  const current = query.data ?? history;

  // Products can also change elsewhere without either pointer moving.
  useOutsideChanges(query.retry);

  const [written, setWritten] = useState<readonly StoreRevision[]>([]);
  const unread = written.filter((mine) => !current.revisions.some((revision) => revision.id === mine.id));
  const revisions = unread.length === 0 ? current.revisions : [...unread, ...current.revisions];

  const [lastShown, setLastShown] = useState(initial.revisionId);
  const pointed = revisions.some((revision) => revision.id === store.draftRevId);
  const revisionId = pointed ? store.draftRevId : lastShown;
  if (revisionId !== lastShown) setLastShown(revisionId);

  return {
    revisionId,
    revision: revisions.find((revision) => revision.id === revisionId),
    revisions,
    products: current.products,
    failed: !pointed && query.status === "error",
    reload: query.retry,
    remember: (revision) => setWritten((all) => [revision, ...all]),
  };
}

"use client";

import { useEffect, type ReactNode } from "react";
import { ErrorState } from "@/components/ui";
import { useGatewayQuery } from "@/features/gateway/hooks";
import { MOCK_STORAGE_KEY } from "@/mocks/storage-key";
import { LiveStore } from "./live-store";
import { useRefreshOnReturn } from "./use-refresh-on-return";
import { verifyPublished, type VerifiedStore } from "./published";
import { StoreSkeleton, StoreUnavailable } from "./store-view";

export interface StoreBridgeProps {
  readonly slug: string;
  // Fingerprint of the store the server rendered, or null when the server does not know the slug.
  readonly fingerprint: string | null;
  // The markup the server rendered, or null when the server does not know the slug.
  readonly serverView: ReactNode | null;
}

// Simulated source only: the browser may hold stores the server does not know, or a newer published copy.
// The first client render matches the server markup, so nothing flashes or mismatches before the check.
export function StoreBridge({ slug, fingerprint, serverView }: StoreBridgeProps) {
  const query = useGatewayQuery(slug, (gateway) => gateway.getPublishedStore(slug));
  const retry = query.retry;
  useRefreshOnReturn(retry);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === MOCK_STORAGE_KEY) retry();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [retry]);

  const browser: VerifiedStore | null =
    query.status === "success" && query.data !== undefined ? verifyPublished(query.data) : null;

  // The server does not know a store that lives only in this browser, so it titled the page as missing. The tab and
  // a screen reader would say so while the store is on screen.
  const browserName = serverView === null ? browser?.published.store.name : undefined;
  useEffect(() => {
    if (browserName !== undefined) document.title = browserName;
  }, [browserName]);

  if (serverView !== null) {
    if (browser !== null && browser.fingerprint !== fingerprint) return <LiveStore published={browser.published} />;
    return serverView;
  }

  if (query.status === "loading") return <StoreSkeleton />;
  if (browser !== null) return <LiveStore published={browser.published} />;
  if (query.status === "error" && query.error?.code !== "NOT_FOUND") {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-16">
        <ErrorState
          headingLevel={1}
          title="This store could not be loaded"
          text="Something went wrong while checking the store. Try again."
          onRetry={retry}
        />
      </div>
    );
  }
  return <StoreUnavailable />;
}

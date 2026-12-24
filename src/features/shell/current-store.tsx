"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { GatewayError, Store } from "@/contract";
import { useGatewayQuery } from "@/features/gateway/hooks";

export interface CurrentStoreValue {
  readonly status: "loading" | "error" | "ready" | "none";
  // The store of the signed-in account, or null while loading, on error, or when there is none.
  readonly store: Store | null;
  readonly error: GatewayError | undefined;
  // Reads the store again.
  readonly refresh: () => void;
}

const CurrentStoreContext = createContext<CurrentStoreValue | null>(null);

// Loads the account's store once for the whole signed-in area.
export function CurrentStoreProvider({ children }: Readonly<{ children: ReactNode }>) {
  const query = useGatewayQuery("current-store", (gateway) => gateway.getMyStore());

  const value = useMemo<CurrentStoreValue>(() => {
    if (query.status === "loading") return { status: "loading", store: null, error: undefined, refresh: query.retry };
    if (query.status === "error") return { status: "error", store: null, error: query.error, refresh: query.retry };
    if (query.data === null || query.data === undefined) return { status: "none", store: null, error: undefined, refresh: query.retry };
    return { status: "ready", store: query.data, error: undefined, refresh: query.retry };
  }, [query.status, query.data, query.error, query.retry]);

  return <CurrentStoreContext value={value}>{children}</CurrentStoreContext>;
}

export function useCurrentStore(): CurrentStoreValue {
  const value = useContext(CurrentStoreContext);
  if (value === null) throw new Error("useCurrentStore must be used inside CurrentStoreProvider");
  return value;
}

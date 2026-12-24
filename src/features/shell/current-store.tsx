"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { GatewayError, Result, Store } from "@/contract";
import { firstStoreRead } from "@/features/gateway/early-store";
import { settle, type GatewayCall } from "@/features/gateway/hooks";
import { useOutsideChanges } from "@/features/gateway/outside-changes";
import { useGateway } from "@/features/gateway/provider";

export interface CurrentStoreValue {
  readonly status: "loading" | "error" | "ready" | "none";
  // The store of the signed-in account, or null while loading, on error, or when there is none.
  readonly store: Store | null;
  readonly error: GatewayError | undefined;
  // Reads the store again. What is on screen stays until the answer arrives, and stays if the read fails.
  readonly refresh: () => Promise<void>;
  // The one way to change the store (generate, save, restore, publish, rename): runs the operation and then
  // reads the store again, whatever the answer, so every screen shows what the gateway now holds.
  readonly change: <T>(operation: GatewayCall<T>) => Promise<Result<T>>;
}

const CurrentStoreContext = createContext<CurrentStoreValue | null>(null);

// Holds the account's store once for the whole signed-in area. Mount it anew for another account.
export function CurrentStoreProvider({ children }: Readonly<{ children: ReactNode }>) {
  const gateway = useGateway();
  const [answer, setAnswer] = useState<Result<Store | null> | null>(null);
  // Only the newest read may be written: an older one that finishes late is ignored.
  const newest = useRef(0);
  const newestRead = useRef<Promise<boolean>>(Promise.resolve(false));

  // Resolves once the newest read has been written, also when a later read overtakes this one. False when it failed.
  const read = useCallback((): Promise<boolean> => {
    const ticket = ++newest.current;
    const answer = ticket === 1 ? firstStoreRead(gateway) : settle(() => gateway.getMyStore());
    const done = answer.then((next) => {
      if (ticket !== newest.current) return newestRead.current;
      setAnswer((shown) => keepShown(shown, next));
      return next.ok;
    });
    newestRead.current = done;
    return done;
  }, [gateway]);

  const refresh = useCallback(async () => {
    await read();
  }, [read]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useOutsideChanges(() => void refresh());

  const change = useCallback(
    async function change<T>(operation: GatewayCall<T>): Promise<Result<T>> {
      const result = await settle(() => operation(gateway));
      // After a change the screen must not stay on the old store because of one failed read.
      if (!(await read())) await read();
      return result;
    },
    [gateway, read],
  );

  const value = useMemo<CurrentStoreValue>(() => {
    const shared = { store: null, error: undefined, refresh, change };
    if (answer === null) return { ...shared, status: "loading" };
    if (!answer.ok) return { ...shared, status: "error", error: answer.error };
    if (answer.data === null) return { ...shared, status: "none" };
    return { ...shared, status: "ready", store: answer.data };
  }, [answer, refresh, change]);

  return <CurrentStoreContext value={value}>{children}</CurrentStoreContext>;
}

// A failed read never replaces a store already shown, and an unchanged one does not render anything again.
function keepShown(shown: Result<Store | null> | null, next: Result<Store | null>): Result<Store | null> {
  if (shown === null || !shown.ok) return next;
  if (!next.ok) return shown;
  return JSON.stringify(shown.data) === JSON.stringify(next.data) ? shown : next;
}

export function useCurrentStore(): CurrentStoreValue {
  const value = useContext(CurrentStoreContext);
  if (value === null) throw new Error("useCurrentStore must be used inside CurrentStoreProvider");
  return value;
}

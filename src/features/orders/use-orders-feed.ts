"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GatewayError, Order, Result } from "@/contract";
import { useGateway } from "@/features/gateway/gateway-context";
import { settle } from "@/features/gateway/hooks";
import { useOutsideChanges } from "@/features/gateway/outside-changes";

// The orders are read again every 30 seconds while the page is visible and somebody is using it. After an error the wait doubles, up to five
// minutes, and it resets on the next good answer. Every read, also one asked by hand, restarts that clock. Nothing
// is read while the tab is hidden.
export const POLL_MS = 30_000;
// The database of the free plan sleeps when nothing reads it, and its hours are limited. A page left open must let it
// sleep, so the checks stop this long after the last click, key, touch or scroll, and go on with the next one.
export const ACTIVE_MS = 3 * 60_000;
const ACTIVITY = ["pointerdown", "keydown", "touchstart", "wheel"] as const;
// A read that has not answered by then counts as a network failure, so a hung request cannot stop the checks.
export const REQUEST_TIMEOUT_MS = 20_000;
const MAX_WAIT_MS = 5 * 60_000;

export function waitAfter(failures: number): number {
  return failures === 0 ? POLL_MS : Math.min(POLL_MS * 2 ** failures, MAX_WAIT_MS);
}

export type FeedState =
  | { readonly status: "loading" }
  // `error` is set when the last read failed: the orders already loaded stay on screen.
  | { readonly status: "ready"; readonly orders: readonly Order[]; readonly updatedAt: number; readonly error?: GatewayError }
  | { readonly status: "error"; readonly error: GatewayError }
  // The session ended: nothing more is read until the merchant signs in again.
  | { readonly status: "ended" };

export interface OrdersFeed {
  readonly state: FeedState;
  readonly refreshing: boolean;
  readonly refresh: () => void;
}

export function useOrdersFeed(storeId: string): OrdersFeed {
  const gateway = useGateway();
  const [state, setState] = useState<FeedState>({ status: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const failures = useRef(0);
  const ended = useRef(false);
  const inFlight = useRef(false);
  const alive = useRef(true);
  // A change heard of while a read is on its way may have missed that answer, so one more read follows it.
  const stale = useRef(false);
  const lastActive = useRef(0);
  // Starts the wait for the next read. Set by the effect that owns the timer.
  const arm = useRef<() => void>(() => {});

  const again = useRef<() => void>(() => {});

  const load = useCallback((): void => {
    if (inFlight.current || ended.current) return;
    inFlight.current = true;
    setRefreshing(true);
    void answerInTime(settle(() => gateway.listOrders(storeId))).then((result) => {
      inFlight.current = false;
      if (!alive.current) return;
      setRefreshing(false);
      if (result.ok) {
        failures.current = 0;
        setState({ status: "ready", orders: result.data, updatedAt: Date.now() });
      } else if (result.error.code === "UNAUTHENTICATED") {
        ended.current = true;
        setState({ status: "ended" });
      } else {
        failures.current += 1;
        setState((previous) =>
          previous.status === "ready" ? { ...previous, error: result.error } : { status: "error", error: result.error },
        );
      }
      if (stale.current && !ended.current) {
        stale.current = false;
        again.current();
      } else arm.current();
    });
  }, [gateway, storeId]);

  // Another tab wrote, or this one came back to the front. A hidden tab waits for the return.
  useOutsideChanges(() => {
    if (document.visibilityState !== "visible") return;
    if (inFlight.current) stale.current = true;
    else load();
  });

  useEffect(() => {
    alive.current = true;
    again.current = load;
    lastActive.current = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let paused = false;

    const stop = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    };
    arm.current = () => {
      stop();
      if (!alive.current || ended.current || document.visibilityState !== "visible") return;
      timer = setTimeout(() => {
        timer = undefined;
        paused = Date.now() - lastActive.current >= ACTIVE_MS;
        if (!paused) load();
      }, waitAfter(failures.current));
    };
    const onActivity = () => {
      lastActive.current = Date.now();
      if (!paused) return;
      paused = false;
      load();
    };
    // Coming back to the tab counts as use. The read itself comes from useOutsideChanges.
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return stop();
      lastActive.current = Date.now();
      paused = false;
    };

    load();
    document.addEventListener("visibilitychange", onVisibility);
    for (const name of ACTIVITY) window.addEventListener(name, onActivity, { passive: true });
    return () => {
      alive.current = false;
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      for (const name of ACTIVITY) window.removeEventListener(name, onActivity);
    };
  }, [load]);

  return { state, refreshing, refresh: load };
}

// The first of the answer and the deadline wins. A late answer is dropped, so it can never replace a newer one.
function answerInTime<T>(answer: Promise<Result<T>>): Promise<Result<T>> {
  return new Promise((resolve) => {
    const deadline = setTimeout(() => resolve({ ok: false, error: { code: "NETWORK" } }), REQUEST_TIMEOUT_MS);
    void answer.then((result) => {
      clearTimeout(deadline);
      resolve(result);
    });
  });
}

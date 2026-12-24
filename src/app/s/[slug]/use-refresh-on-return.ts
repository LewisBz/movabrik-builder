"use client";

import { useEffect, useRef } from "react";

// A tab that was hidden at least this long asks for the store again when it comes back to the front.
export const RETURN_REFRESH_AFTER_MS = 2 * 60_000;

// Event-driven: no timer runs while the tab is open, so an idle store costs no requests. The clock is read
// only when the visibility changes.
export function useRefreshOnReturn(refresh: () => void, afterMs: number = RETURN_REFRESH_AFTER_MS): void {
  const latest = useRef(refresh);
  const hiddenAt = useRef<number | null>(null);

  useEffect(() => {
    latest.current = refresh;
  }, [refresh]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt.current = Date.now();
        return;
      }
      const since = hiddenAt.current;
      hiddenAt.current = null;
      if (since !== null && Date.now() - since >= afterMs) latest.current();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [afterMs]);
}

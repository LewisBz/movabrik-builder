"use client";

import { useEffect, useState } from "react";
import { readSeenAt, writeSeenAt, type SeenStorage } from "./order-model";

// The previous visit's date, read once when the list opens. The new visit's date is saved when the merchant leaves
// the page or hides the tab, so the orders placed while the page was open are new on the next visit.
function browserStorage(): SeenStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function useLastVisit(storeId: string): string | null {
  const [seenAt] = useState<string | null>(() => {
    const storage = browserStorage();
    return storage === null ? null : readSeenAt(storage, storeId);
  });

  useEffect(() => {
    const save = () => {
      const storage = browserStorage();
      if (storage === null) return;
      try {
        writeSeenAt(storage, storeId, new Date().toISOString());
      } catch {
        // Storage can be full or blocked. The marks then stay as they were, which is harmless.
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") save();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", save);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [storeId]);

  return seenAt;
}

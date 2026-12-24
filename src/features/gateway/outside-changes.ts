import { useEffect, useRef } from "react";
import { MOCK_STORAGE_KEY } from "@/mocks/storage-key";

// Calls `onChange` when the data may have changed without this page doing it: another tab wrote the
// simulated source, or the page came back to the front after being hidden.
export function useOutsideChanges(onChange: () => void): void {
  const latest = useRef(onChange);

  useEffect(() => {
    latest.current = onChange;
  });

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === MOCK_STORAGE_KEY) latest.current();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") latest.current();
    };
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
}

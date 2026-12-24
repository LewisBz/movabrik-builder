import { useSyncExternalStore } from "react";

// Below the width where the list is a table. The same value as Tailwind's `md`, so markup and styles agree.
const NARROW = "(max-width: 47.99rem)";

export function useNarrowScreen(): boolean {
  return useSyncExternalStore(subscribe, isNarrow, () => false);
}

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia?.(NARROW);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

function isNarrow(): boolean {
  return window.matchMedia?.(NARROW).matches ?? false;
}

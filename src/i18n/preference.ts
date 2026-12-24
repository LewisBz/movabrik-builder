import { DEFAULT_LANGUAGE, parseLanguage, type Language } from "./language";

const KEY = "movabrik.language";
const listeners = new Set<() => void>();
// Used when the browser blocks storage: the choice then lasts until the page is loaded again.
let memory: Language | null = null;

export function readLanguage(): Language {
  try {
    return parseLanguage(window.localStorage.getItem(KEY)) ?? memory ?? DEFAULT_LANGUAGE;
  } catch {
    return memory ?? DEFAULT_LANGUAGE;
  }
}

export function saveLanguage(language: Language): void {
  memory = language;
  try {
    window.localStorage.setItem(KEY, language);
  } catch {
    // Blocked storage: kept in memory.
  }
  for (const listener of listeners) listener();
}

export function subscribeToLanguage(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === KEY) listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

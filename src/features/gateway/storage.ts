import { createMemoryStorage, type MockStorage } from "@/mocks/gateway-mock";

const PROBE_KEY = "storefront-builder.storage-probe";

// localStorage can be missing or throw (private mode, disabled storage). Then the state lives in memory.
export function createBrowserStorage(local: Storage | undefined): MockStorage {
  const memory = createMemoryStorage();
  if (!local || !canWrite(local)) return memory;

  let fallback: MockStorage | null = null;
  const switchToMemory = (): MockStorage => {
    fallback ??= memory;
    return fallback;
  };

  return {
    getItem(key) {
      if (fallback) return fallback.getItem(key);
      try {
        return local.getItem(key);
      } catch {
        return switchToMemory().getItem(key);
      }
    },
    setItem(key, value) {
      if (fallback) {
        fallback.setItem(key, value);
        return;
      }
      try {
        local.setItem(key, value);
      } catch {
        switchToMemory().setItem(key, value);
      }
    },
  };
}

export function browserLocalStorage(): Storage | undefined {
  // During server rendering there is no browser storage, and reading it on the server warns.
  if (typeof window === "undefined") return undefined;
  try {
    return globalThis.localStorage ?? undefined;
  } catch {
    return undefined;
  }
}

function canWrite(local: Storage): boolean {
  try {
    local.setItem(PROBE_KEY, "1");
    local.removeItem(PROBE_KEY);
    return true;
  } catch {
    return false;
  }
}

// A name for this tab that survives a reload, and the names of the tabs open right now. It uses the Web Locks of
// the browser: a lock is held for as long as the page lives and is released by the browser when it goes.

const SESSION_KEY = "movabrik-builder:tab";
const LOCK_PREFIX = "movabrik-builder:tab:";

let claimed: Promise<string> | null = null;

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function read(): string | null {
  try {
    return window.sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

// Holds the lock of this name until the page goes. Resolves false when another page holds it.
function hold(locks: LockManager, id: string): Promise<boolean> {
  return new Promise((resolve) => {
    void locks.request(`${LOCK_PREFIX}${id}`, { ifAvailable: true }, (lock) => {
      resolve(lock !== null);
      return lock === null ? undefined : new Promise<never>(() => {});
    });
  });
}

async function claim(): Promise<string> {
  let id = read() ?? newId();
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (locks !== undefined) {
    // A duplicated tab starts with the same name as its source, so it takes a new one.
    while (!(await hold(locks, id))) id = newId();
  }
  try {
    window.sessionStorage.setItem(SESSION_KEY, id);
  } catch {
    // Blocked storage: the name lasts until the page is loaded again.
  }
  return id;
}

export function tabId(): Promise<string> {
  claimed ??= claim();
  return claimed;
}

export async function openTabIds(): Promise<ReadonlySet<string>> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (locks === undefined) return new Set();
  const state = await locks.query();
  return new Set(
    (state.held ?? []).flatMap((lock) => (lock.name?.startsWith(LOCK_PREFIX) ? [lock.name.slice(LOCK_PREFIX.length)] : [])),
  );
}

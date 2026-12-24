import { parseStoredCart, serializeCart, type CartLine } from "./cart-model";

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

type Listener = () => void;

const KEY_PREFIX = "movabrik.cart.v1.";

export function cartStorageKey(slug: string): string {
  return `${KEY_PREFIX}${slug}`;
}

const EMPTY: readonly CartLine[] = Object.freeze([]);

// One cart per store slug. The tab keeps the truth in memory; storage is a copy that survives reloads and
// is shared between tabs. Storage that throws (blocked, full) never stops the cart from working.
export class CartStore {
  private readonly cache = new Map<string, readonly CartLine[]>();
  private readonly listeners = new Map<string, Set<Listener>>();

  constructor(private readonly storage: KeyValueStorage | null) {}

  read(slug: string): readonly CartLine[] {
    const cached = this.cache.get(slug);
    if (cached !== undefined) return cached;
    const loaded = this.loadFromStorage(slug);
    this.cache.set(slug, loaded);
    return loaded;
  }

  write(slug: string, lines: readonly CartLine[]): void {
    const next: readonly CartLine[] = lines.length === 0 ? EMPTY : Object.freeze([...lines]);
    this.cache.set(slug, next);
    try {
      this.storage?.setItem(cartStorageKey(slug), serializeCart(next));
    } catch {
      // Blocked or full storage: the cart stays in memory for this tab.
    }
    this.notify(slug);
  }

  subscribe(slug: string, listener: Listener): () => void {
    const set = this.listeners.get(slug) ?? new Set<Listener>();
    set.add(listener);
    this.listeners.set(slug, set);
    return () => {
      set.delete(listener);
    };
  }

  // Called for every storage event of the page. Only keys of carts change anything. A null key means another tab
  // cleared the whole storage, so every cart is read again from it.
  handleStorageEvent(key: string | null, newValue: string | null): void {
    if (key === null) {
      for (const slug of [...this.cache.keys()]) this.cache.delete(slug);
      for (const slug of [...this.listeners.keys()]) this.notify(slug);
      return;
    }
    if (!key.startsWith(KEY_PREFIX)) return;
    const slug = key.slice(KEY_PREFIX.length);
    this.cache.set(slug, Object.freeze(parseStoredCart(newValue)));
    this.notify(slug);
  }

  private loadFromStorage(slug: string): readonly CartLine[] {
    try {
      return Object.freeze(parseStoredCart(this.storage?.getItem(cartStorageKey(slug)) ?? null));
    } catch {
      return EMPTY;
    }
  }

  private notify(slug: string): void {
    for (const listener of this.listeners.get(slug) ?? []) listener();
  }
}

// Browser storage, or null when the browser blocks it. Reading localStorage itself can throw.
export function browserStorage(): KeyValueStorage | null {
  try {
    const storage = window.localStorage;
    return { getItem: (key) => storage.getItem(key), setItem: (key, value) => storage.setItem(key, value) };
  } catch {
    return null;
  }
}

let shared: CartStore | undefined;

// The one store of this page. Its storage listener is attached the first time it is used in the browser.
export function cartStore(): CartStore {
  if (shared === undefined) {
    shared = new CartStore(typeof window === "undefined" ? null : browserStorage());
    if (typeof window !== "undefined") {
      window.addEventListener("storage", (event) => {
        shared?.handleStorageEvent(event.key, event.newValue);
      });
    }
  }
  return shared;
}

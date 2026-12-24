import { beforeEach, describe, expect, it, vi } from "vitest";
import { CartStore, cartStorageKey, type KeyValueStorage } from "./cart-store";

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

const KEY = cartStorageKey("casa-esencia");

describe("cart store", () => {
  let storage: ReturnType<typeof memoryStorage>;
  beforeEach(() => {
    storage = memoryStorage();
  });

  it("keeps each store's cart apart", () => {
    const store = new CartStore(storage);
    store.write("casa-esencia", [{ productId: "p-1", quantity: 2 }]);
    store.write("hilo-urbano", [{ productId: "p-9", quantity: 1 }]);
    expect(store.read("casa-esencia")).toEqual([{ productId: "p-1", quantity: 2 }]);
    expect(store.read("hilo-urbano")).toEqual([{ productId: "p-9", quantity: 1 }]);
    expect(cartStorageKey("a")).not.toBe(cartStorageKey("b"));
  });

  it("persists a cart so that a new store instance, as after a reload, reads it back", () => {
    new CartStore(storage).write("casa-esencia", [{ productId: "p-1", quantity: 3 }]);
    expect(storage.data.get(KEY)).toContain('"productId":"p-1"');
    expect(new CartStore(storage).read("casa-esencia")).toEqual([{ productId: "p-1", quantity: 3 }]);
  });

  it("recovers to an empty cart when the stored text is corrupt", () => {
    storage = memoryStorage({ [KEY]: "{broken" });
    expect(new CartStore(storage).read("casa-esencia")).toEqual([]);
  });

  it("keeps working in memory when storage is blocked for reading or writing", () => {
    const blocked: KeyValueStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    const store = new CartStore(blocked);
    expect(store.read("casa-esencia")).toEqual([]);
    store.write("casa-esencia", [{ productId: "p-1", quantity: 1 }]);
    expect(store.read("casa-esencia")).toEqual([{ productId: "p-1", quantity: 1 }]);
  });

  it("works with no storage at all", () => {
    const store = new CartStore(null);
    store.write("casa-esencia", [{ productId: "p-1", quantity: 1 }]);
    expect(store.read("casa-esencia")).toEqual([{ productId: "p-1", quantity: 1 }]);
  });

  it("returns the same array until the cart changes, so subscribers can compare by reference", () => {
    const store = new CartStore(storage);
    store.write("casa-esencia", [{ productId: "p-1", quantity: 1 }]);
    expect(store.read("casa-esencia")).toBe(store.read("casa-esencia"));
  });

  it("notifies only the subscribers of the store that changed", () => {
    const store = new CartStore(storage);
    const mine = vi.fn();
    const other = vi.fn();
    store.subscribe("casa-esencia", mine);
    store.subscribe("hilo-urbano", other);
    store.write("casa-esencia", [{ productId: "p-1", quantity: 1 }]);
    expect(mine).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
  });

  it("stops notifying after unsubscribe", () => {
    const store = new CartStore(storage);
    const listener = vi.fn();
    const unsubscribe = store.subscribe("casa-esencia", listener);
    unsubscribe();
    store.write("casa-esencia", []);
    expect(listener).not.toHaveBeenCalled();
  });

  it("follows a change made in another tab and ignores other keys", () => {
    const store = new CartStore(storage);
    store.write("casa-esencia", [{ productId: "p-1", quantity: 1 }]);
    const listener = vi.fn();
    store.subscribe("casa-esencia", listener);

    store.handleStorageEvent(KEY, serializeLike([{ productId: "p-2", quantity: 4 }]));
    expect(store.read("casa-esencia")).toEqual([{ productId: "p-2", quantity: 4 }]);
    expect(listener).toHaveBeenCalledTimes(1);

    store.handleStorageEvent(KEY, null);
    expect(store.read("casa-esencia")).toEqual([]);

    store.handleStorageEvent("some-other-key", serializeLike([{ productId: "p-3", quantity: 1 }]));
    expect(listener).toHaveBeenCalledTimes(2);
    expect(store.read("casa-esencia")).toEqual([]);
  });
});

function serializeLike(lines: { productId: string; quantity: number }[]): string {
  return JSON.stringify({ version: 1, lines });
}

import { describe, expect, it, vi } from "vitest";
import { createBrowserStorage, sharedBrowserStorage } from "./storage";

function fakeLocalStorage(options: { readonly broken?: boolean; readonly failWrites?: boolean } = {}): Storage {
  const values = new Map<string, string>();
  const fail = (): never => {
    throw new DOMException("denied", "QuotaExceededError");
  };
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    key: () => null,
    removeItem: (key: string) => {
      if (options.broken || options.failWrites) fail();
      values.delete(key);
    },
    getItem: (key: string) => {
      if (options.broken) fail();
      return values.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      if (options.broken || options.failWrites) fail();
      values.set(key, value);
    },
  } as Storage;
}

describe("createBrowserStorage", () => {
  it("keeps values in localStorage when it is usable", () => {
    const local = fakeLocalStorage();
    const storage = createBrowserStorage(local);
    storage.setItem("state", "one");
    expect(local.getItem("state")).toBe("one");
    expect(storage.getItem("state")).toBe("one");
  });

  it("falls back to memory when localStorage is missing", () => {
    const storage = createBrowserStorage(undefined);
    storage.setItem("state", "memory");
    expect(storage.getItem("state")).toBe("memory");
  });

  it("falls back to memory when localStorage throws on every access (private mode)", () => {
    const storage = createBrowserStorage(fakeLocalStorage({ broken: true }));
    expect(storage.getItem("state")).toBeNull();
    storage.setItem("state", "kept");
    expect(storage.getItem("state")).toBe("kept");
  });

  it("switches to memory when a write fails after the probe succeeded", () => {
    const local = fakeLocalStorage();
    const storage = createBrowserStorage(local);
    (local as { setItem: Storage["setItem"] }).setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
    storage.setItem("state", "after-quota");
    expect(storage.getItem("state")).toBe("after-quota");
  });
});

describe("sharedBrowserStorage", () => {
  it("is one storage for the whole page, so a blocked browser keeps the session between route groups", () => {
    const blocked = vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });

    sharedBrowserStorage().setItem("key", "value");

    expect(sharedBrowserStorage().getItem("key")).toBe("value");
    blocked.mockRestore();
  });
});

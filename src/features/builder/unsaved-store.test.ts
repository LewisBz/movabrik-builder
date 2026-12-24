import { describe, expect, it } from "vitest";
import { createDefaultSnapshot } from "@/contract";
import { clearUnsaved, keyOf, listUnsaved, pickRecovery, writeUnsaved, type UnsavedEdits } from "./unsaved-store";

const PRODUCTS = ["p-1"];

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    key: (index: number) => [...items.keys()][index] ?? null,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  } satisfies Storage;
}

const base = createDefaultSnapshot("Shop", "en");
const edits: UnsavedEdits = {
  baseRevisionId: "rev-1",
  edited: true,
  snapshot: { ...base, theme: { ...base.theme, scale: "lg" } },
  drafts: [{ key: "hero.headline", sectionId: "hero", field: "headline", label: "Headline", text: "", message: "Write something here." }],
};

const read = (storage: Storage, store = "store-1") => listUnsaved(store, PRODUCTS, storage).map((record) => record.edits);
const stored = (snapshot: unknown) => JSON.stringify({ savedAt: 1, baseRevisionId: "rev-1", edited: true, snapshot, drafts: [] });
const withFeatured = (ids: readonly string[]) => ({
  ...edits.snapshot,
  sections: edits.snapshot.sections.map((section) =>
    section.type === "ProductGrid" ? { ...section, props: { ...section.props, featuredProductIds: ids } } : section,
  ),
});

describe("unsaved edits in this browser", () => {
  it("returns what was written, validated", () => {
    const storage = memoryStorage();
    expect(writeUnsaved("store-1", "tab-a", edits, storage)).toBe(true);
    expect(read(storage)).toEqual([edits]);
  });

  it("never offers one store's edits to another, which is another account's", () => {
    const storage = memoryStorage();
    writeUnsaved("store-1", "tab-a", edits, storage);
    expect(read(storage, "store-2")).toEqual([]);
    expect(read(storage, "store")).toEqual([]);
  });

  it("keeps each tab's work apart, newest first", () => {
    const storage = memoryStorage();
    writeUnsaved("store-1", "tab-a", edits, storage, 1);
    writeUnsaved("store-1", "tab-b", { ...edits, baseRevisionId: "rev-2" }, storage, 2);
    expect(listUnsaved("store-1", PRODUCTS, storage).map((record) => record.tabId)).toEqual(["tab-b", "tab-a"]);
    clearUnsaved("store-1", "tab-b", storage);
    expect(read(storage)).toEqual([edits]);
  });

  it("offers this tab's own record first, else one whose tab is gone, never an open tab's", () => {
    const records = [
      { tabId: "open", savedAt: 3, edits },
      { tabId: "gone", savedAt: 2, edits },
      { tabId: "mine", savedAt: 1, edits },
    ];
    expect(pickRecovery(records, "mine", new Set(["open", "mine"]))?.tabId).toBe("mine");
    expect(pickRecovery(records, "new", new Set(["open"]))?.tabId).toBe("gone");
    expect(pickRecovery(records.slice(0, 1), "new", new Set(["open"]))).toBeNull();
  });

  it.each([
    ["is not JSON", "{not json"],
    ["has a snapshot the contract refuses", stored({ ...edits.snapshot, sections: [] })],
    ["has a draft of the wrong shape", JSON.stringify({ savedAt: 1, baseRevisionId: "rev-1", edited: true, snapshot: edits.snapshot, drafts: [{ key: 1 }] })],
  ])("ignores a copy that %s", (_name, raw) => {
    const storage = memoryStorage();
    storage.setItem(keyOf("store-1", "tab-a"), raw);
    expect(read(storage)).toEqual([]);
  });

  it("drops a featured product that left the catalogue and keeps the rest of the edits", () => {
    const storage = memoryStorage();
    storage.setItem(keyOf("store-1", "tab-a"), stored(withFeatured(["p-1", "gone"])));
    expect(read(storage)[0]?.snapshot).toEqual(withFeatured(["p-1"]));
  });

  it("reports a refused write instead of throwing", () => {
    const storage = memoryStorage();
    storage.setItem = () => {
      throw new Error("quota");
    };
    expect(writeUnsaved("store-1", "tab-a", edits, storage)).toBe(false);
  });
});

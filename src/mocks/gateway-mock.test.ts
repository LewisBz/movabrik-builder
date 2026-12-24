import { describe, expect, it, vi } from "vitest";
import { ASSET_MANIFEST, createDefaultSnapshot, validateSnapshot, type Result, type StoreSnapshot } from "@/contract";
import { describeGateway } from "./gateway-contract";
import { FIXTURE_PASSWORD, FIXTURES, MOCK_STATE_VERSION, MOCK_STORAGE_KEY } from "./fixtures";
import { createMemoryStorage, createMockGateway, type MockStorage } from "./gateway-mock";

describeGateway("mock gateway", () => createMockGateway({ latencyMs: 0 }));

function fakeStorage(): MockStorage & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

function expectOk<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(`expected ok, got ${result.error.code}`);
  return result.data;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

const PERFUME_SLUG = "casa-esencia";

async function signedInGateway(storage: MockStorage = createMemoryStorage()) {
  const gateway = createMockGateway({ storage, latencyMs: 0 });
  const session = expectOk(await gateway.signIn({ email: FIXTURES.users[0]?.email ?? "", password: FIXTURE_PASSWORD }));
  return { gateway, session };
}

describe("persistence", () => {
  it("keeps state in the injected storage as versioned JSON", async () => {
    const storage = fakeStorage();
    await signedInGateway(storage);
    const raw = storage.values.get(MOCK_STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw ?? "{}")).toMatchObject({ version: MOCK_STATE_VERSION });
  });

  it("restores the session and stores in a new gateway with the same storage", async () => {
    const storage = fakeStorage();
    const { gateway } = await signedInGateway(storage);
    const created = expectOk(await gateway.getMyStore());
    const again = createMockGateway({ storage, latencyMs: 0 });
    expect(expectOk(await again.getSession())?.userId).toBe(FIXTURES.users[0]?.id);
    expect(expectOk(await again.getMyStore())?.id).toBe(created?.id);
  });

  it("resets to fixtures when the stored JSON is corrupt", async () => {
    const storage = fakeStorage();
    storage.values.set(MOCK_STORAGE_KEY, "{not json");
    const gateway = createMockGateway({ storage, latencyMs: 0 });
    expect((await gateway.signIn({ email: FIXTURES.users[0]?.email ?? "", password: FIXTURE_PASSWORD })).ok).toBe(true);
  });

  it("resets to fixtures when the stored version is outdated", async () => {
    const storage = fakeStorage();
    storage.values.set(MOCK_STORAGE_KEY, JSON.stringify({ version: 0, stores: [] }));
    const gateway = createMockGateway({ storage, latencyMs: 0 });
    expect((await gateway.getPublishedStore(PERFUME_SLUG)).ok).toBe(true);
  });

  it("resets to fixtures when the stored shape is invalid", async () => {
    const storage = fakeStorage();
    storage.values.set(MOCK_STORAGE_KEY, JSON.stringify({ version: MOCK_STATE_VERSION, stores: "nope" }));
    const gateway = createMockGateway({ storage, latencyMs: 0 });
    expect((await gateway.getPublishedStore(PERFUME_SLUG)).ok).toBe(true);
  });

  it("works with the in-memory option when no storage is given", async () => {
    const gateway = createMockGateway({ latencyMs: 0 });
    expect((await gateway.getPublishedStore(PERFUME_SLUG)).ok).toBe(true);
  });
});

describe("shared storage", () => {
  const customer = { name: "Ana Pérez", phone: "3001234567", address: "Calle 10 # 5-20", city: "Bogotá", notes: "" };
  const order = () => ({
    requestId: crypto.randomUUID(),
    slug: PERFUME_SLUG,
    items: [{ productId: "prod-esencia-01", quantity: 1 }],
    customer,
  });

  it("sees writes made by another gateway and does not overwrite them", async () => {
    const storage = createMemoryStorage();
    const { gateway: first } = await signedInGateway(storage);
    const second = createMockGateway({ storage, latencyMs: 0 });
    const before = expectOk(await first.listOrders("store-esencia")).length;

    expectOk(await second.createOrder(order()));
    expect(expectOk(await first.listOrders("store-esencia"))).toHaveLength(before + 1);

    expectOk(await first.createOrder(order()));
    expect(expectOk(await second.listOrders("store-esencia"))).toHaveLength(before + 2);
  });

  it("does not change the fixtures used by other storages", async () => {
    const { gateway } = await signedInGateway();
    expectOk(await gateway.updateStoreSettings({ storeId: "store-esencia", name: "Renamed" }));
    const other = createMockGateway({ latencyMs: 0 });
    expect(expectOk(await other.getPublishedStore(PERFUME_SLUG)).store.name).toBe("Casa Esencia");
  });

  it("leaves no partial change when the generator throws", async () => {
    const storage = createMemoryStorage();
    const gateway = createMockGateway({
      storage,
      latencyMs: 0,
      generator: () => {
        throw new Error("model down");
      },
    });
    const demo = expectOk(await gateway.startDemo());
    const store = expectOk(await gateway.getMyStore());
    const before = storage.getItem(MOCK_STORAGE_KEY);
    const result = await gateway.generateStore({ storeId: demo.storeId, prompt: "perfumes", baseRevId: store?.draftRevId ?? "" });
    expect(result).toEqual({ ok: false, error: { code: "UNKNOWN" } });
    expect(storage.getItem(MOCK_STORAGE_KEY)).toBe(before);
  });

  it("reports a failed write and keeps the earlier state", async () => {
    const storage = fakeStorage();
    let full = false;
    const gateway = createMockGateway({
      latencyMs: 0,
      storage: {
        getItem: storage.getItem,
        setItem: (key, value) => {
          if (full) throw new Error("quota exceeded");
          storage.setItem(key, value);
        },
      },
    });
    expectOk(await gateway.startDemo());
    full = true;
    expect(await gateway.signOut()).toEqual({ ok: false, error: { code: "UNKNOWN" } });
    expect(expectOk(await gateway.getSession())?.isDemo).toBe(true);
  });
});

describe("demo catalogue and currency", () => {
  it("gives the demo the whole catalogue, three products per niche, in COP", async () => {
    const gateway = createMockGateway({ latencyMs: 0 });
    const demo = expectOk(await gateway.startDemo());
    const products = expectOk(await gateway.listProducts(demo.storeId));
    expect(products).toHaveLength(12);
    for (const niche of ["perfume", "fashion", "home", "tech"] as const) {
      const matching = products.filter((product) =>
        ASSET_MANIFEST.some((asset) => asset.assetId === product.assetId && (asset.niches as readonly string[]).includes(niche)),
      );
      expect(matching, niche).toHaveLength(3);
    }
    expect(expectOk(await gateway.getMyStore())?.currency).toBe("COP");
  });

  it("uses COP for new stores and fixture stores, with costs in pesos", async () => {
    const gateway = createMockGateway({ latencyMs: 0 });
    expectOk(await gateway.signUp({ email: "new.owner@example.test", password: "correct-horse" }));
    expect(expectOk(await gateway.createStore({ name: "Casa Nueva" })).currency).toBe("COP");
    expect(FIXTURES.stores.map((entry) => entry.store.currency)).toEqual(["COP", "COP", "COP"]);
    expect(FIXTURES.products.filter((product) => product.cost < 30000)).toEqual([]);
  });
});

describe("forced failures and latency", () => {
  it("returns the configured error for an operation", async () => {
    const gateway = createMockGateway({ latencyMs: 0, failures: { getPublishedStore: { code: "NETWORK" } } });
    expect(await gateway.getPublishedStore(PERFUME_SLUG)).toEqual({ ok: false, error: { code: "NETWORK" } });
  });

  it("keeps retryAfter for a rate-limit failure", async () => {
    const gateway = createMockGateway({ latencyMs: 0, failures: { generateStore: { code: "RATE_LIMITED", retryAfter: 42 } } });
    expect(await gateway.generateStore({ storeId: "x", prompt: "perfume", baseRevId: "y" })).toEqual({
      ok: false,
      error: { code: "RATE_LIMITED", retryAfter: 42 },
    });
  });

  it("waits for the configured latency before answering", async () => {
    vi.useFakeTimers();
    try {
      const gateway = createMockGateway({ latencyMs: 200 });
      let settled = false;
      const pending = gateway.getPublishedStore(PERFUME_SLUG).then(() => {
        settled = true;
      });
      await vi.advanceTimersByTimeAsync(199);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await pending;
      expect(settled).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("copies and isolation", () => {
  it("returns copies, so callers cannot change the stored state", async () => {
    const gateway = createMockGateway({ latencyMs: 0 });
    const first = expectOk(await gateway.getPublishedStore(PERFUME_SLUG));
    first.snapshot.sections.length = 0;
    first.snapshot.theme.paletteId = "neon-pink" as never;
    const second = expectOk(await gateway.getPublishedStore(PERFUME_SLUG));
    expect(second.snapshot.sections.length).toBeGreaterThan(0);
    expect(second.snapshot.theme.paletteId).not.toBe("neon-pink");
  });

  it("gives each demo visitor a separate store", async () => {
    const storage = createMemoryStorage();
    const visitorA = createMockGateway({ storage, latencyMs: 0 });
    const demoA = expectOk(await visitorA.startDemo());
    const visitorB = createMockGateway({ latencyMs: 0 });
    const demoB = expectOk(await visitorB.startDemo());
    expect(demoA.storeId).not.toBe(demoB.storeId);
    expect(demoA.session.isDemo).toBe(true);
  });

  it("uses the injected id and clock for new records", async () => {
    const now = new Date("2026-12-23T12:00:00.000Z");
    let counter = 0;
    const gateway = createMockGateway({ latencyMs: 0, now: () => now, createId: () => `id_${++counter}` });
    const demo = expectOk(await gateway.startDemo());
    expect(demo.storeId).toMatch(/^id_/);
    const revisions = expectOk(await gateway.listRevisions(demo.storeId));
    expect(revisions[0]?.createdAt).toBe(now.toISOString());
  });
});

describe("prompt to store generation", () => {
  async function demoGateway() {
    let counter = 0;
    const gateway = createMockGateway({ latencyMs: 0, createId: () => `id${++counter}` });
    const demo = expectOk(await gateway.startDemo());
    const store = expectOk(await gateway.getMyStore());
    if (!store) throw new Error("demo store missing");
    return { gateway, demo, store };
  }

  function heroNiches(snapshot: StoreSnapshot): readonly string[] {
    const hero = snapshot.sections.find((section) => section.type === "HeroBanner");
    const asset = ASSET_MANIFEST.find((entry) => entry.assetId === hero?.props.assetId);
    return asset?.niches ?? [];
  }

  it("turns the guide prompt into a complete dark perfume store", async () => {
    const { gateway, store } = await demoGateway();
    const generated = expectOk(
      await gateway.generateStore({ storeId: store.id, prompt: "quiero vender perfumes elegantes, estilo oscuro", baseRevId: store.draftRevId }),
    );
    expect(generated.usedFallback).toBe(false);
    expect(generated.revision.authorType).toBe("AI");
    expect(generated.revision.snapshot.theme.paletteId).toBe("midnight-gold");
    expect(heroNiches(generated.revision.snapshot)).toContain("perfume");
  });

  it.each([
    ["perfumes", "perfume"],
    ["ropa de moda", "fashion"],
    ["fashion clothing", "fashion"],
    ["decoración del hogar", "home"],
    ["tienda de tecnologia", "tech"],
    ["tecnología y gadgets", "tech"],
  ])("maps %j to the %s niche", async (prompt, niche) => {
    const { gateway, store } = await demoGateway();
    const generated = expectOk(await gateway.generateStore({ storeId: store.id, prompt, baseRevId: store.draftRevId }));
    expect(heroNiches(generated.revision.snapshot)).toContain(niche);
  });

  it("still returns a valid store for an unknown prompt", async () => {
    const { gateway, store } = await demoGateway();
    const generated = expectOk(await gateway.generateStore({ storeId: store.id, prompt: "xyz zzz", baseRevId: store.draftRevId }));
    expect(generated.usedFallback).toBe(false);
    expect(validateSnapshot(generated.revision.snapshot, []).ok).toBe(true);
  });

  it("is deterministic for the same prompt", async () => {
    const first = await demoGateway();
    const second = await demoGateway();
    const a = expectOk(await first.gateway.generateStore({ storeId: first.store.id, prompt: "perfumes elegantes", baseRevId: first.store.draftRevId }));
    const b = expectOk(await second.gateway.generateStore({ storeId: second.store.id, prompt: "perfumes elegantes", baseRevId: second.store.draftRevId }));
    expect(a.revision.snapshot).toEqual(b.revision.snapshot);
  });

  it("falls back to the default template when the generator output is invalid, twice", async () => {
    const gateway = createMockGateway({ latencyMs: 0, generator: () => ({ schemaVersion: "9" }) });
    const demo = expectOk(await gateway.startDemo());
    const store = expectOk(await gateway.getMyStore());
    if (!store) throw new Error("demo store missing");
    expect(demo.storeId).toBe(store.id);
    const generated = expectOk(await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId: store.draftRevId }));
    expect(generated.usedFallback).toBe(true);
    expect(generated.revision.snapshot).toEqual(createDefaultSnapshot("Demo store"));
  });

  it("rejects an empty prompt with VALIDATION", async () => {
    const { gateway, store } = await demoGateway();
    const result = await gateway.generateStore({ storeId: store.id, prompt: "   ", baseRevId: store.draftRevId });
    expect(result).toEqual({ ok: false, error: { code: "VALIDATION" } });
  });

  it("limits prompts to 15 per hour and reports when the next one is allowed", async () => {
    let clock = new Date("2026-12-23T12:00:00.000Z");
    const gateway = createMockGateway({ latencyMs: 0, now: () => clock });
    expectOk(await gateway.startDemo());
    const store = expectOk(await gateway.getMyStore());
    if (!store) throw new Error("demo store missing");
    let baseRevId = store.draftRevId;
    for (let index = 0; index < 15; index += 1) {
      const generated = expectOk(await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId }));
      baseRevId = generated.revision.id;
    }
    const blocked = await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId });
    expect(blocked).toEqual({ ok: false, error: { code: "RATE_LIMITED", retryAfter: 3600 } });

    clock = new Date(clock.getTime() + 3600 * 1000);
    expect((await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId })).ok).toBe(true);
  });

  it("rejects a stale base revision with CONFLICT and leaves the draft unchanged", async () => {
    const { gateway, store } = await demoGateway();
    const result = await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId: "rev_old" });
    expect(result).toEqual({ ok: false, error: { code: "CONFLICT" } });
    const after = expectOk(await gateway.getMyStore());
    expect(after?.draftRevId).toBe(store.draftRevId);
  });
});

describe("stored data is shaped to the contract", () => {
  it("keeps the fixture snapshots valid after a full round trip through storage", async () => {
    const storage = fakeStorage();
    const gateway = createMockGateway({ storage, latencyMs: 0 });
    const page = expectOk(await gateway.getPublishedStore(PERFUME_SLUG));
    const productIds = page.products.map((product) => product.id);
    expect(validateSnapshot(clone(page.snapshot), productIds).ok).toBe(true);
  });
});

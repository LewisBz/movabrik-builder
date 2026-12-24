import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDefaultSnapshot, type Result, type StorefrontGateway } from "@/contract";
import { describeGateway } from "@/mocks/gateway-contract";
import { keywordGenerator, type SnapshotGenerator } from "@/server/modules/generation";
import type { IdentityProvider } from "@/server/modules/identity";
import { createCookieJar, createMemoryIdentity } from "@/test/database/memory-identity";
import { createTestDatabase, type TestDatabase } from "@/test/database/test-database";
import { createGateway } from "./create-gateway";

const PASSWORD = "correct-horse-battery";
const CUSTOMER = { name: "Ana Pérez", phone: "3001234567", address: "Calle 10 # 5-20", city: "Bogotá", notes: "" };

let database: TestDatabase;
let identity: IdentityProvider;
const onPublicChange = vi.fn<(slug: string) => void>();

beforeAll(async () => {
  database = await createTestDatabase();
  identity = createMemoryIdentity(database.db);
});
afterAll(() => database.close());

// Each call is a new browser: its own cookies and address, over the same database.
function browser(options: { readonly generator?: SnapshotGenerator; readonly clientAddress?: string } = {}): StorefrontGateway {
  return createGateway({
    db: database.db,
    identity,
    generator: options.generator ?? keywordGenerator,
    cookies: createCookieJar(),
    clientAddress: options.clientAddress ?? randomUUID(),
    passwordResetUrl: "http://localhost:3000/reset-password",
    onPublicChange,
  });
}

// The same suite the simulated gateway passes, now against Postgres.
describeGateway("server gateway", () => browser());

async function merchant(options?: Parameters<typeof browser>[0]) {
  const gateway = browser(options);
  data(await gateway.signUp({ email: `${randomUUID()}@example.test`, password: PASSWORD }));
  const store = data(await gateway.createStore({ name: "Casa Prueba" }));
  return { gateway, store };
}

describe("server gateway", () => {
  it("keeps every store operation out of reach of another merchant", async () => {
    const { gateway: owner, store } = await merchant();
    const [product] = data(await owner.importCatalog(store.id));
    const { gateway: other } = await merchant();
    const storeId = store.id;
    const snapshot = createDefaultSnapshot("Robada");

    const attempts = await Promise.all([
      other.listRevisions(storeId),
      other.listProducts(storeId),
      other.listOrders(storeId),
      other.importCatalog(storeId),
      other.updateStoreSettings({ storeId, name: "Robada" }),
      other.updateProductPrice({ storeId, productId: product!.id, price: 1 }),
      other.saveRevision({ storeId, parentRevId: store.draftRevId, snapshot, message: "Robada" }),
      other.generateStore({ storeId, prompt: "perfumes", baseRevId: store.draftRevId }),
      other.publishRevision({ storeId, revisionId: store.draftRevId }),
      other.restoreRevision({ storeId, revisionId: store.draftRevId }),
    ]);

    expect(attempts.map(code)).toEqual(attempts.map(() => "NOT_FOUND"));
    expect(data(await owner.getMyStore())).toEqual(store);
  });

  it("refuses to publish a revision of another store", async () => {
    const { store: foreign } = await merchant();
    const { gateway, store } = await merchant();
    expect(code(await gateway.publishRevision({ storeId: store.id, revisionId: foreign.draftRevId }))).toBe("NOT_FOUND");
  });

  it("lets only one of two simultaneous saves win", async () => {
    const { gateway, store } = await merchant();
    const save = (message: string) =>
      gateway.saveRevision({ storeId: store.id, parentRevId: store.draftRevId, snapshot: createDefaultSnapshot(message), message });
    const results = await Promise.all([save("First tab"), save("Second tab")]);
    expect(results.map(code).sort()).toEqual(["CONFLICT", "OK"]);
    expect(data(await gateway.listRevisions(store.id))).toHaveLength(2);
  });

  it("creates one store when the same user asks twice at once", async () => {
    const gateway = browser();
    data(await gateway.signUp({ email: `${randomUUID()}@example.test`, password: PASSWORD }));
    const results = await Promise.all([gateway.createStore({ name: "Una" }), gateway.createStore({ name: "Otra" })]);
    expect(results.map(code).sort()).toEqual(["CONFLICT", "OK"]);
  });

  it("numbers simultaneous orders of a store one after another", async () => {
    const { gateway, store } = await merchant();
    const [product] = data(await gateway.importCatalog(store.id));
    data(await gateway.publishRevision({ storeId: store.id, revisionId: store.draftRevId }));
    const order = () => browser().createOrder({ slug: store.slug, items: [{ productId: product!.id, quantity: 1 }], customer: CUSTOMER });
    const receipts = (await Promise.all([order(), order(), order()])).map(data);
    expect(receipts.map((receipt) => receipt.number).sort()).toEqual(["ORD-000001", "ORD-000002", "ORD-000003"]);
  });

  it("keeps the price of a sold product when the catalogue changes", async () => {
    const { gateway, store } = await merchant();
    const [product] = data(await gateway.importCatalog(store.id));
    data(await gateway.publishRevision({ storeId: store.id, revisionId: store.draftRevId }));
    data(await browser().createOrder({ slug: store.slug, items: [{ productId: product!.id, quantity: 2 }], customer: CUSTOMER }));
    data(await gateway.updateProductPrice({ storeId: store.id, productId: product!.id, price: 5 }));
    const [order] = data(await gateway.listOrders(store.id));
    expect(order?.items[0]?.unitPrice).toBe(product!.price);
  });

  it("keeps a changed price when the catalogue is imported again", async () => {
    const { gateway, store } = await merchant();
    const first = data(await gateway.importCatalog(store.id));
    data(await gateway.updateProductPrice({ storeId: store.id, productId: first[0]!.id, price: 123 }));
    const second = data(await gateway.importCatalog(store.id));
    expect(second.map((product) => product.id)).toEqual(first.map((product) => product.id));
    expect(second[0]?.price).toBe(123);
  });

  it("falls back to the template when the generator never answers a valid store", async () => {
    const generate = vi.fn<SnapshotGenerator["generate"]>().mockResolvedValue({ sections: "<script>" });
    const { gateway, store } = await merchant({ generator: { generate } });
    const result = data(await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId: store.draftRevId }));
    expect(result.usedFallback).toBe(true);
    expect(result.revision.snapshot).toEqual(createDefaultSnapshot("Casa Prueba"));
    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls[1]?.[0].issues.length).toBeGreaterThan(0);
  });

  it("limits prompts per user and says when to try again", async () => {
    const { gateway, store } = await merchant();
    let baseRevId = store.draftRevId;
    for (let used = 0; used < 15; used += 1) {
      baseRevId = data(await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId })).revision.id;
    }
    const refused = await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId });
    expect(refused).toEqual({ ok: false, error: { code: "RATE_LIMITED", retryAfter: expect.any(Number) } });
  });

  it("limits sign-in attempts from one address", async () => {
    const attacker = browser({ clientAddress: "203.0.113.7" });
    const attempts = await Promise.all(
      Array.from({ length: 31 }, () => attacker.signIn({ email: "ana@example.test", password: "guess" })),
    );
    expect(attempts.map(code).filter((value) => value === "RATE_LIMITED")).toHaveLength(1);
  });

  it("refreshes the public page only for a published store", async () => {
    const { gateway, store } = await merchant();
    onPublicChange.mockClear();
    data(await gateway.importCatalog(store.id));
    expect(onPublicChange).not.toHaveBeenCalled();
    data(await gateway.publishRevision({ storeId: store.id, revisionId: store.draftRevId }));
    data(await gateway.updateStoreSettings({ storeId: store.id, name: "Casa Nueva" }));
    expect(onPublicChange.mock.calls).toEqual([[store.slug], [store.slug]]);
  });

  it("answers UNKNOWN and logs the cause when a module throws", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { gateway, store } = await merchant({ generator: { generate: () => Promise.reject(new Error("model is down")) } });
    expect(code(await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId: store.draftRevId }))).toBe("UNKNOWN");
    expect(log).toHaveBeenCalledWith("gateway operation failed", { operation: "generateStore", message: "model is down" });
    log.mockRestore();
  });
});

describe("migrations", () => {
  it("gives browsers no access to any table, and leaves row level security on", async () => {
    const { rows } = await database.pool.query<{ relname: string; relrowsecurity: boolean; open: boolean }>(
      `select c.relname, c.relrowsecurity,
              has_table_privilege('anon', c.oid, 'select, insert, update, delete')
                or has_table_privilege('authenticated', c.oid, 'select, insert, update, delete') as open
         from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'`,
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((row) => row.open || !row.relrowsecurity)).toEqual([]);
  });

  it("refuses to rewrite a revision, and removes a user's data with the user", async () => {
    const { gateway, store } = await merchant();
    data(await gateway.importCatalog(store.id));
    const change = database.pool.query("update store_revisions set message = 'x' where store_id = $1", [store.id]);
    await expect(change).rejects.toThrow(/cannot be changed/);

    const session = data(await gateway.getSession());
    await database.pool.query('delete from auth."user" where id = $1', [session?.userId]);
    const left = await database.pool.query("select 1 from store_revisions where store_id = $1", [store.id]);
    expect(left.rows).toEqual([]);
  });
});

function data<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(`expected ok, got ${result.error.code}`);
  return result.data;
}

function code(result: Result<unknown>): string {
  return result.ok ? "OK" : result.error.code;
}

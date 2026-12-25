import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { MAX_PHOTOS_PER_STORE, createDefaultSnapshot, phoneKey, type Result, type StorefrontGateway } from "@/contract";
import { describeGateway } from "@/mocks/gateway-contract";
import { samplePhoto } from "@/mocks/sample-photo";
import { keywordAssistant, keywordGenerator, type EditAssistant, type SnapshotGenerator } from "@/server/modules/generation";
import type { IdentityProvider } from "@/server/modules/identity";
import { createOrganizations } from "@/server/modules/organizations";
import { createDatabases } from "@/server/shared/database";
import type { OrganizationId } from "@/server/shared/organization";
import { createCookieJar, createMemoryIdentity } from "@/test/database/memory-identity";
import { createMemoryPhotos } from "@/test/database/memory-photos";
import { createDatabase } from "@/test/database/setup.mjs";
import { createTestDatabase, type TestDatabase } from "@/test/database/test-database";
import { createGateway } from "./create-gateway";

const PASSWORD = "correct-horse-battery";
const CUSTOMER = { name: "Ana Pérez", phone: "3001234567", address: "Calle 10 # 5-20", city: "Bogotá", notes: "" };

let database: TestDatabase;
let identity: IdentityProvider;
const photoStorage = createMemoryPhotos();
const onPublicChange = vi.fn<(slug: string) => void>();

// Each group of tests has a database of its own.
function useDatabase(options?: Parameters<typeof createTestDatabase>[0]): void {
  beforeAll(async () => {
    database = await createTestDatabase(options);
    identity = createMemoryIdentity(database.databases.platform);
  });
  afterAll(() => database.close());
}

// Each call is a new browser: its own cookies and address, over the same database.
interface BrowserOptions {
  readonly generator?: SnapshotGenerator;
  readonly assistant?: EditAssistant;
  readonly clientAddress?: string;
}

function browser(options: BrowserOptions = {}): StorefrontGateway {
  return createGateway({
    databases: database.databases,
    identity,
    generator: options.generator ?? keywordGenerator,
    assistant: options.assistant ?? keywordAssistant,
    photoStorage,
    cookies: createCookieJar(),
    clientAddress: options.clientAddress ?? randomUUID(),
    passwordResetUrl: () => "http://localhost:3000/reset-password",
    onPublicChange,
  });
}

async function merchant(options?: Parameters<typeof browser>[0]) {
  const gateway = browser(options);
  data(await gateway.signUp({ email: `${randomUUID()}@example.test`, password: PASSWORD }));
  const store = data(await gateway.createStore({ name: "Casa Prueba" }));
  const userId = data(await gateway.getSession())!.userId;
  const organizationId = (await createOrganizations({ db: database.databases.platform }).findFor(userId))!;
  // What the server sees of the tables while it works for this business.
  return { gateway, store, userId, organizationId, rows: database.databases.forOrganization(organizationId) };
}

async function sellingMerchant() {
  const seller = await merchant();
  const [product] = data(await seller.gateway.importCatalog(seller.store.id));
  data(await seller.gateway.uploadPhoto({ storeId: seller.store.id, image: samplePhoto() }));
  data(await seller.gateway.publishRevision({ storeId: seller.store.id, revisionId: seller.store.draftRevId }));
  const items = [{ productId: product!.id, quantity: 1 }];
  data(await browser().createOrder({ requestId: randomUUID(), slug: seller.store.slug, items, customer: CUSTOMER }));
  return seller;
}

// On Amplify the app connects as a role that skips the policies, so everything has to hold without them too.
describe.each([
  { role: "a role the policies apply to", skipPolicies: false },
  { role: "a role that skips the policies, as on Amplify", skipPolicies: true },
])("server gateway with $role", ({ skipPolicies }) => {
  useDatabase({ skipPolicies });

  // The same suite the simulated gateway passes, now against Postgres.
  describeGateway("shared", () => browser());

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
      other.listCustomers(storeId),
      other.importCatalog(storeId),
      other.updateStoreSettings({ storeId, name: "Robada" }),
      other.updateProductPrice({ storeId, productId: product!.id, price: 1 }),
      other.updateProductPhoto({ storeId, productId: product!.id, assetId: "neutral-texture-01" }),
      other.createProduct({ storeId, title: "Robado", category: "x", price: 1, cost: 1, assetId: "neutral-texture-01" }),
      other.uploadPhoto({ storeId, image: samplePhoto() }),
      other.listPhotos(storeId),
      other.saveRevision({ storeId, parentRevId: store.draftRevId, snapshot, message: "Robada" }),
      other.generateStore({ storeId, prompt: "perfumes", baseRevId: store.draftRevId }),
      other.proposeEdits({ storeId, prompt: "colores oscuros", language: "es", snapshot }),
      other.publishRevision({ storeId, revisionId: store.draftRevId }),
      other.restoreRevision({ storeId, revisionId: store.draftRevId }),
    ]);

    expect(attempts.map(code)).toEqual(attempts.map(() => "NOT_FOUND"));
    expect(data(await owner.getMyStore())).toEqual(store);
  });

  it("answers each business with its own rows and nothing else", async () => {
    const sellers = [await sellingMerchant(), await sellingMerchant()];
    for (const { gateway, store } of sellers) {
      expect(data(await gateway.getMyStore())?.id).toBe(store.id);
      expect(data(await gateway.listRevisions(store.id)).map((revision) => revision.id)).toEqual([store.draftRevId]);
      expect(new Set(data(await gateway.listProducts(store.id)).map((product) => product.storeId))).toEqual(new Set([store.id]));
      expect(data(await gateway.listOrders(store.id)).map((order) => order.storeId)).toEqual([store.id]);
      expect(data(await gateway.listCustomers(store.id))).toMatchObject([{ orderCount: 1 }]);

      const visited = data(await browser().getPublishedStore(store.slug));
      expect(new Set(visited.products.map((product) => product.storeId))).toEqual(new Set([store.id]));
    }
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
    const order = () => browser().createOrder({ requestId: randomUUID(), slug: store.slug, items: [{ productId: product!.id, quantity: 1 }], customer: CUSTOMER });
    const receipts = (await Promise.all([order(), order(), order()])).map(data);
    expect(receipts.map((receipt) => receipt.number).sort()).toEqual(["ORD-000001", "ORD-000002", "ORD-000003"]);
  });

  it("records one order when the same one arrives several times at once", async () => {
    const { gateway, store } = await merchant();
    const [product] = data(await gateway.importCatalog(store.id));
    data(await gateway.publishRevision({ storeId: store.id, revisionId: store.draftRevId }));
    const order = { requestId: randomUUID(), slug: store.slug, items: [{ productId: product!.id, quantity: 1 }], customer: CUSTOMER };
    const receipts = (await Promise.all([1, 2, 3, 4].map(() => browser().createOrder(order)))).map(data);
    expect(new Set(receipts.map((receipt) => receipt.number))).toEqual(new Set(["ORD-000001"]));
    expect(data(await gateway.listOrders(store.id))).toHaveLength(1);
    // The refused copies leave no gap in the numbers.
    const next = data(await browser().createOrder({ ...order, requestId: randomUUID() }));
    expect(next.number).toBe("ORD-000002");
  });

  it("keeps the price of a sold product when the catalogue changes", async () => {
    const { gateway, store } = await merchant();
    const [product] = data(await gateway.importCatalog(store.id));
    data(await gateway.publishRevision({ storeId: store.id, revisionId: store.draftRevId }));
    data(await browser().createOrder({ requestId: randomUUID(), slug: store.slug, items: [{ productId: product!.id, quantity: 2 }], customer: CUSTOMER }));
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

  it("lets the assistant use only what belongs to the store, and tells it what was wrong", async () => {
    const { gateway: other, store: theirs } = await merchant();
    const photo = data(await other.uploadPhoto({ storeId: theirs.id, image: samplePhoto() }));
    const edit = { op: "setBanner", section: "hero", props: { assetId: photo.id } };
    const propose = vi.fn<EditAssistant["propose"]>().mockResolvedValue({ reply: "Done.", edits: [edit] });
    const { gateway, store } = await merchant({ assistant: { costsMoney: false, propose } });
    const ask = { storeId: store.id, prompt: "use a nicer photo", language: "en", snapshot: createDefaultSnapshot("Casa Prueba") } as const;
    expect(data(await gateway.proposeEdits(ask))).toEqual({ edits: [], reply: "This change is not allowed." });
    expect(propose.mock.calls.map(([request]) => request.issues.length)).toEqual([0, 1]);
  });

  it("does not let the assistant say that it changed something when the store stays the same", async () => {
    const edit = { op: "setProducts", section: "products", props: { showPrice: true } };
    const propose = vi.fn<EditAssistant["propose"]>().mockResolvedValue({ reply: "Puse los precios en dólares.", edits: [edit] });
    const { gateway, store } = await merchant({ assistant: { costsMoney: false, propose } });
    const ask = { storeId: store.id, prompt: "precios en dólares", language: "es", snapshot: createDefaultSnapshot("Casa Prueba") } as const;
    expect(data(await gateway.proposeEdits(ask))).toEqual({ edits: [], reply: "Eso dejaría la tienda como está, así que no cambié nada." });
    expect(propose).toHaveBeenCalledTimes(2);
  });

  it("limits prompts per business and says when to try again", async () => {
    const { gateway, store } = await merchant();
    let baseRevId = store.draftRevId;
    for (let used = 0; used < 30; used += 1) {
      baseRevId = data(await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId })).revision.id;
    }
    const refused = await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId });
    expect(refused).toEqual({ ok: false, error: { code: "RATE_LIMITED", retryAfter: expect.any(Number) } });
    const snapshot = createDefaultSnapshot("Casa Prueba");
    expect(await gateway.proposeEdits({ storeId: store.id, prompt: "colores oscuros", language: "es", snapshot })).toEqual(refused);
  });

  it("counts what costs money against a limit of the day for the business", async () => {
    const propose = vi.fn<EditAssistant["propose"]>().mockResolvedValue({ reply: "Done.", edits: [] });
    const { gateway, store } = await merchant({ assistant: { costsMoney: true, propose } });
    const ask = { storeId: store.id, prompt: "colores oscuros", language: "es", snapshot: createDefaultSnapshot("Casa Prueba") } as const;
    // At the same time, so none of them can slip past.
    const answers = await Promise.all(Array.from({ length: 22 }, () => gateway.proposeEdits(ask)));
    expect(answers.filter(({ ok }) => ok)).toHaveLength(20);
    expect(propose).toHaveBeenCalledTimes(20);
    const refused = answers.find(({ ok }) => !ok);
    expect(refused).toMatchObject({ error: { code: "RATE_LIMITED" } });
    expect(refused?.ok === false && refused.error.retryAfter).toBeGreaterThan(23 * 60 * 60);
  });

  it("stops the spending of the whole platform at a limit of the day", async () => {
    const propose = vi.fn<EditAssistant["propose"]>().mockResolvedValue({ reply: "Done.", edits: [] });
    const { gateway, store } = await merchant({ assistant: { costsMoney: true, propose } });
    const ask = { storeId: store.id, prompt: "colores oscuros", language: "es", snapshot: createDefaultSnapshot("Casa Prueba") } as const;
    const everyone = "bucket like 'model-platform:%'";
    await database.pool.query(`delete from rate_limit_events where ${everyone}`);
    data(await gateway.proposeEdits(ask));
    try {
      await database.pool.query(
        `insert into rate_limit_events (bucket) select bucket from rate_limit_events, generate_series(1, 199) where ${everyone}`,
      );
      expect(code(await gateway.proposeEdits(ask))).toBe("RATE_LIMITED");
      expect(propose).toHaveBeenCalledTimes(1);
    } finally {
      await database.pool.query(`delete from rate_limit_events where ${everyone}`);
    }
  });

  it("makes a new store with the words of the model, on top of a template", async () => {
    const edits = [
      { op: "setBanner", section: "hero", props: { headline: "Velas que cuentan historias" } },
      { op: "setTheme", theme: { paletteId: "sage-cream" } },
    ];
    const propose = vi.fn<EditAssistant["propose"]>().mockResolvedValue({ reply: "Listo.", edits });
    const { gateway, store } = await merchant({ assistant: { costsMoney: true, propose } });
    const built = data(await gateway.generateStore({ storeId: store.id, prompt: "vendo velas hechas a mano", baseRevId: store.draftRevId }));
    expect(built.usedFallback).toBe(false);
    expect(built.revision.snapshot.theme.paletteId).toBe("sage-cream");
    expect(JSON.stringify(built.revision.snapshot)).toContain("Velas que cuentan historias");
    expect(propose.mock.calls[0]?.[0]).toMatchObject({ task: "build", prompt: "vendo velas hechas a mano" });
  });

  it("still makes a store from the template when the model fails, and says so", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const propose of [vi.fn().mockRejectedValue(new Error("down")), vi.fn().mockResolvedValue("<h1>Hi</h1>")]) {
      const { gateway, store } = await merchant({ assistant: { costsMoney: true, propose } });
      const built = data(await gateway.generateStore({ storeId: store.id, prompt: "perfumes elegantes", baseRevId: store.draftRevId }));
      expect(built.usedFallback).toBe(true);
      expect(built.revision.snapshot.sections.length).toBeGreaterThan(2);
    }
    log.mockRestore();
  });

  it("limits sign-in attempts from one address", async () => {
    const attacker = browser({ clientAddress: "203.0.113.7" });
    const attempts = await Promise.all(
      Array.from({ length: 31 }, () => attacker.signIn({ email: "ana@example.test", password: "guess" })),
    );
    expect(attempts.map(code).filter((value) => value === "RATE_LIMITED")).toHaveLength(1);
  });

  it("leaves no file behind when a photo cannot be recorded", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { gateway, store } = await merchant();
    const before = photoStorage.size();
    await database.pool.query("alter table media_assets add constraint refuse_all check (false) not valid");
    try {
      expect(code(await gateway.uploadPhoto({ storeId: store.id, image: samplePhoto() }))).toBe("UNKNOWN");
    } finally {
      await database.pool.query("alter table media_assets drop constraint refuse_all");
      log.mockRestore();
    }
    expect(photoStorage.size()).toBe(before);
  });

  it("gives photos ids that follow the order of creation, and a random address", async () => {
    const { gateway, store, rows } = await merchant();
    data(await gateway.uploadPhoto({ storeId: store.id, image: samplePhoto() }));
    const [row] = await rows.query<{ id: string; public_id: string }>("select id, public_id from media_assets where store_id = $1", [store.id]);
    expect(row?.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(Math.abs(parseInt(row!.id.replaceAll("-", "").slice(0, 12), 16) - Date.now())).toBeLessThan(60_000);
    expect(row?.public_id).not.toContain(row!.id.replaceAll("-", "").slice(0, 12));
  });

  it("stops at the maximum of photos of a store", async () => {
    const { gateway, store, rows } = await merchant();
    await rows.query(
      `insert into media_assets (store_id, public_id, content_type, bytes, width, height)
       select $1, 'photo-' || replace(gen_random_uuid()::text, '-', ''), 'image/webp', 1, 1, 1 from generate_series(1, $2)`,
      [store.id, MAX_PHOTOS_PER_STORE],
    );
    expect(code(await gateway.uploadPhoto({ storeId: store.id, image: samplePhoto() }))).toBe("CONFLICT");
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

// These ask the database directly, without the checks of the code: what is left when a query forgets its filter.
describe("separation between businesses in the database", () => {
  useDatabase();
  const TABLES = ["stores", "store_revisions", "products", "order_counters", "customers", "orders", "order_items", "media_assets"];

  it("covers every table that belongs to a business", async () => {
    const { rows } = await database.pool.query<{ table: string; protected: boolean }>(
      `select c.relname as table, c.relrowsecurity and c.relforcerowsecurity and a.attnotnull
                and exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polname = 'organization_isolation') as protected
         from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attname = 'organization_id' and not a.attisdropped
        where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname <> 'memberships'`,
    );
    expect(rows.map((row) => row.table).sort()).toEqual([...TABLES].sort());
    expect(rows.filter((row) => !row.protected)).toEqual([]);
  });

  it("shows each business its own rows, and none without a business", async () => {
    const sellers = [await sellingMerchant(), await sellingMerchant()];
    for (const table of TABLES) {
      const all = `select organization_id from ${table}`;
      for (const { rows, organizationId } of sellers) {
        const visible = await rows.query<{ organization_id: string }>(all);
        expect(new Set(visible.map((row) => row.organization_id)), table).toEqual(new Set([organizationId]));
      }
      expect((await database.pool.query(all)).rows, table).toEqual([]);
    }
  });

  it("refuses to change, move or add rows of another business", async () => {
    const victim = await sellingMerchant();
    const { rows, store, organizationId } = await merchant();
    const change = "update products set price = 1 where store_id = $1 returning id";
    expect(await rows.query(change, [victim.store.id])).toEqual([]);
    expect(await rows.query("delete from orders where store_id = $1 returning id", [victim.store.id])).toEqual([]);
    const add = "insert into order_counters (organization_id, store_id, last_number) values ($1, $2, 9)";
    await expect(rows.query(add, [victim.organizationId, victim.store.id])).rejects.toThrow(/row-level security/);
    // Its own organization, but the store of the other one.
    await expect(rows.query(add, [organizationId, victim.store.id])).rejects.toThrow(/order_counters_store_fkey|_pkey/);
    // A product of its own, with a photo of the other one.
    const [photo] = await victim.rows.query<{ public_id: string }>("select public_id from media_assets");
    const show = `insert into products (store_id, title, category, price, cost, asset_id, supplier_ref) values ($1, 'x', 'x', 1, 1, $2, 'x')`;
    await expect(rows.query(show, [store.id, photo!.public_id])).rejects.toThrow(/products_photo_fkey/);
    await expect(rows.query("update stores set organization_id = $1 where id = $2", [victim.organizationId, store.id])).rejects.toThrow(
      /row-level security/,
    );
  });

  it("shows a visitor the published store of one address and nothing else", async () => {
    const { store } = await sellingMerchant();
    const { store: hidden } = await merchant();
    const seen = (slug: string, table: string) => database.databases.forAddress(slug).query<{ id: string }>(`select id from ${table}`);
    expect(await seen(store.slug, "stores")).toEqual([{ id: store.id }]);
    expect(await seen(store.slug, "orders")).toEqual([]);
    expect(await seen(hidden.slug, "stores")).toEqual([]);
  });

  it("keeps the business when the account of its owner is deleted", async () => {
    const { rows, store, userId, organizationId } = await sellingMerchant();
    await database.pool.query('delete from auth."user" where id = $1', [userId]);
    expect(await rows.query("select id from stores")).toEqual([{ id: store.id }]);
    expect(await rows.query("select id from orders")).toHaveLength(1);

    await database.pool.query("delete from organizations where id = $1", [organizationId]);
    for (const table of TABLES) expect(await rows.query(`select 1 from ${table}`), table).toEqual([]);
  });
});

describe("migrations", () => {
  useDatabase();

  it("turns the buyers of earlier orders into customers", async () => {
    const { pool, close } = await createDatabase({
      async beforeMigration(file, old) {
        if (!file.endsWith("_add_customers.sql")) return;
        const buyer = (id: string, phone: string) =>
          `('${id}', 'o1', 's1', 'ORD-00000${id}', 10, 5, 'Eva', '${phone}', 'Calle 10', 'Cali')`;
        await old.query(`
          begin;
          insert into organizations (id, name) values ('o1', 'Casa Ana');
          select set_config('app.organization_id', 'o1', true);
          insert into stores (id, slug, name, currency, draft_rev_id) values ('s1', 'casa-ana', 'Casa Ana', 'COP', 'r1');
          insert into store_revisions (id, store_id, author_type, message, diff_summary, snapshot)
            values ('r1', 's1', 'MANUAL', 'm', 'd', '{"schemaVersion": 1}');
          insert into orders (id, organization_id, store_id, number, total, margin, customer_name, customer_phone, customer_address, customer_city)
            values ${[buyer("1", "300 123 4567"), buyer("2", "+57 3001234567"), buyer("3", "310 555 0000")].join(", ")};
          commit;`);
      },
    });
    try {
      const rows = createDatabases(async () => pool).forOrganization("o1" as OrganizationId);
      const orders = await rows.query<{ id: string; key: string; request_id: string }>(
        "select o.id, c.phone_key as key, o.request_id from orders o join customers c on c.id = o.customer_id order by o.id",
      );
      expect(orders).toEqual([
        { id: "1", key: phoneKey("300 123 4567", "COP"), request_id: "1" },
        { id: "2", key: phoneKey("+57 3001234567", "COP"), request_id: "2" },
        { id: "3", key: phoneKey("310 555 0000", "COP"), request_id: "3" },
      ]);
      expect((await pool.query("select 1 from orders")).rows).toEqual([]);
    } finally {
      await close();
    }
  });

  it("gives each store that existed before organizations one of its own", async () => {
    const { pool, close } = await createDatabase({
      async beforeMigration(file, old) {
        if (!file.endsWith("_add_organizations.sql")) return;
        await old.query(`
          insert into auth."user" (id) values ('ana'), ('luis');
          begin;
          insert into stores (id, owner_id, slug, name, currency, draft_rev_id)
            values ('s1', 'ana', 'casa-ana', 'Casa Ana', 'COP', 'r1'), ('s2', 'luis', 'casa-luis', 'Casa Luis', 'COP', 'r2');
          insert into store_revisions (id, store_id, author_type, message, diff_summary, snapshot)
            values ('r1', 's1', 'MANUAL', 'm', 'd', '{"schemaVersion": 1}'), ('r2', 's2', 'MANUAL', 'm', 'd', '{"schemaVersion": 1}');
          insert into orders (id, store_id, number, total, margin, customer_name, customer_phone, customer_address, customer_city)
            values ('o1', 's1', 'ORD-000001', 10, 5, 'Eva', '3001234567', 'Calle 10', 'Cali');
          insert into order_items (order_id, position, product_id, title, quantity, unit_price, unit_cost)
            values ('o1', 1, 'p1', 'Taza', 1, 10, 5);
          commit;`);
      },
    });
    try {
      const databases = createDatabases(async () => pool);
      const organizations = createOrganizations({ db: databases.platform });
      const [ana, luis] = [await organizations.findFor("ana"), await organizations.findFor("luis")];
      const seen = (id: typeof ana, sql: string) => databases.forOrganization(id!).query(sql);
      const history = "select s.id, r.id as revision from stores s join store_revisions r on r.store_id = s.id";
      expect(await seen(ana, history)).toEqual([{ id: "s1", revision: "r1" }]);
      expect(await seen(luis, history)).toEqual([{ id: "s2", revision: "r2" }]);
      expect(await seen(ana, "select title from order_items")).toEqual([{ title: "Taza" }]);
      expect(await seen(luis, "select title from order_items")).toEqual([]);
    } finally {
      await close();
    }
  });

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

  it("refuses to rewrite a revision", async () => {
    const { store, rows } = await merchant();
    await expect(rows.query("update store_revisions set message = 'x' where store_id = $1", [store.id])).rejects.toThrow(
      /cannot be changed/,
    );
  });
});

function data<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(`expected ok, got ${result.error.code}`);
  return result.data;
}

function code(result: Result<unknown>): string {
  return result.ok ? "OK" : result.error.code;
}

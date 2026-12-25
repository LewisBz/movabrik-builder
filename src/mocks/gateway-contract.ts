import { describe, expect, it } from "vitest";
import {
  createDefaultSnapshot,
  isPhotoId,
  MONEY_MAX_MINOR,
  StoreCustomerSchema,
  validateSnapshot,
  type CreateOrderInput,
  type Layer,
  type Result,
  type StorefrontGateway,
} from "@/contract";
import { samplePhoto } from "./sample-photo";

// Behaviour every StorefrontGateway adapter must show. Written against the interface only,
// so the same suite runs against the simulated adapter and the real one.

const PASSWORD = "correct-horse-battery";
const PRIVATE_KEYS = ["cost", "margin", "supplierRef"];
const CUSTOMER = { name: "Ana Pérez", phone: "3001234567", address: "Calle 10 # 5-20", city: "Bogotá", notes: "" };

export function describeGateway(name: string, factory: () => StorefrontGateway): void {
  describe(`${name} contract`, () => {
    it("reports no session before anyone signs in", async () => {
      const gateway = factory();
      expect(expectOk(await gateway.getSession())).toBeNull();
    });

    it("signs a user up and signs out", async () => {
      const gateway = factory();
      const email = uniqueEmail();
      const session = expectOk(await gateway.signUp({ email, password: PASSWORD }));
      expect(session.email).toBe(email);
      expect(session.isDemo).toBe(false);
      expectOk(await gateway.signOut());
      expect(expectOk(await gateway.getSession())).toBeNull();
    });

    it("rejects a wrong password with UNAUTHENTICATED", async () => {
      const gateway = factory();
      const email = uniqueEmail();
      expectOk(await gateway.signUp({ email, password: PASSWORD }));
      expectOk(await gateway.signOut());
      expectError(await gateway.signIn({ email, password: "not-the-password" }), "UNAUTHENTICATED");
    });

    it("rejects a short password on sign-up with VALIDATION", async () => {
      const gateway = factory();
      expectError(await gateway.signUp({ email: uniqueEmail(), password: "short" }), "VALIDATION");
    });

    it("returns UNAUTHENTICATED for store operations without a session", async () => {
      const gateway = factory();
      expectError(await gateway.getMyStore(), "UNAUTHENTICATED");
      expectError(await gateway.createStore({ name: "Casa Prueba" }), "UNAUTHENTICATED");
      expectError(await gateway.listRevisions("store-x"), "UNAUTHENTICATED");
      expectError(await gateway.listProducts("store-x"), "UNAUTHENTICATED");
      expectError(await gateway.listOrders("store-x"), "UNAUTHENTICATED");
      expectError(await gateway.listCustomers("store-x"), "UNAUTHENTICATED");
      expectError(await gateway.listPhotos("store-x"), "UNAUTHENTICATED");
      expectError(await gateway.uploadPhoto({ storeId: "store-x", image: samplePhoto() }), "UNAUTHENTICATED");
    });

    it("starts a demo with its own store for each visitor", async () => {
      const first = expectOk(await factory().startDemo());
      const second = expectOk(await factory().startDemo());
      expect(first.session.isDemo).toBe(true);
      expect(first.storeId).not.toBe(second.storeId);
    });

    it("creates a store with a draft and no published version", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Prueba" }));
      expect(store.name).toBe("Casa Prueba");
      expect(store.publishedRevId).toBeNull();
      expect(store.draftRevId).toBeTruthy();
      expect(expectOk(await gateway.getMyStore())?.id).toBe(store.id);
    });

    it("keeps another user's store out of reach with NOT_FOUND", async () => {
      const gateway = factory();
      const store = expectOk(await createStoreAs(gateway, "Casa Ajena"));
      await gateway.signOut();
      await signedIn(gateway);
      expectError(await gateway.listRevisions(store.id), "NOT_FOUND");
      expectError(await gateway.updateStoreSettings({ storeId: store.id, name: "Robada" }), "NOT_FOUND");
    });

    it("generates an AI revision that becomes the draft and passes validation", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Prueba" }));
      const generated = expectOk(
        await gateway.generateStore({ storeId: store.id, prompt: "quiero vender perfumes elegantes, estilo oscuro", baseRevId: store.draftRevId }),
      );
      expect(generated.revision.authorType).toBe("AI");
      expect(generated.revision.parentRevId).toBe(store.draftRevId);
      const products = expectOk(await gateway.listProducts(store.id));
      expect(validateSnapshot(generated.revision.snapshot, products.map((p) => p.id)).ok).toBe(true);
      expect(expectOk(await gateway.getMyStore())?.draftRevId).toBe(generated.revision.id);
    });

    it("rejects generation from a stale draft with CONFLICT", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Prueba" }));
      expectError(await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId: "rev-stale" }), "CONFLICT");
    });

    it("sets the snapshot language from the prompt", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Prueba" }));
      const spanish = expectOk(
        await gateway.generateStore({ storeId: store.id, prompt: "quiero vender ropa para cada día", baseRevId: store.draftRevId }),
      );
      expect(spanish.revision.snapshot.language).toBe("es");
      const english = expectOk(
        await gateway.generateStore({ storeId: store.id, prompt: "a shop for linen shirts", baseRevId: spanish.revision.id }),
      );
      expect(english.revision.snapshot.language).toBe("en");
    });

    it("proposes one change for one request, and saves nothing", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Prueba" }));
      const snapshot = createDefaultSnapshot("Casa Prueba", "es");
      const proposal = expectOk(await gateway.proposeEdits({ storeId: store.id, prompt: "Haz el título más grande", language: "es", snapshot }));
      expect(proposal.reply).toBe("Agrandé el título.");
      expect(proposal.edits).toEqual([
        { op: "customizeSection", section: "hero" },
        { op: "scaleLayer", section: "hero", layer: "title", by: 1 },
      ]);
      expect(expectOk(await gateway.getMyStore())?.draftRevId).toBe(store.draftRevId);
      expect(expectOk(await gateway.listRevisions(store.id))).toHaveLength(1);
    });

    it("answers a request that it does not understand with words and no changes", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Prueba" }));
      const ask = { storeId: store.id, prompt: "something with more soul", language: "en", snapshot: createDefaultSnapshot("Casa Prueba") } as const;
      const proposal = expectOk(await gateway.proposeEdits(ask));
      expect(proposal.edits).toEqual([]);
      expect(proposal.reply).toBeTruthy();
      expectError(await gateway.proposeEdits({ ...ask, prompt: "  " }), "VALIDATION");
      expectError(await gateway.proposeEdits({ ...ask, storeId: "store-x" }), "NOT_FOUND");
      expectOk(await gateway.signOut());
      expectError(await gateway.proposeEdits(ask), "UNAUTHENTICATED");
    });

    it("saves a manual revision and leaves earlier revisions unchanged", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Prueba" }));
      const before = expectOk(await gateway.listRevisions(store.id));
      const original = structuredClone(before[0]);

      const saved = expectOk(
        await gateway.saveRevision({
          storeId: store.id,
          parentRevId: store.draftRevId,
          snapshot: { ...createDefaultSnapshot("Casa Prueba"), theme: { ...createDefaultSnapshot("Casa Prueba").theme, paletteId: "midnight-gold" } },
          message: "Dark theme",
        }),
      );
      expect(saved.authorType).toBe("MANUAL");
      expect(saved.diffSummary).toBe("Theme updated");

      const after = expectOk(await gateway.listRevisions(store.id));
      expect(after.find((revision) => revision.id === original?.id)).toEqual(original);
    });

    it("rejects a save whose parent is not the current draft with CONFLICT", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Prueba" }));
      expectError(
        await gateway.saveRevision({ storeId: store.id, parentRevId: "rev-stale", snapshot: createDefaultSnapshot("Casa Prueba"), message: "Late" }),
        "CONFLICT",
      );
    });

    it("rejects a snapshot that features a product outside the catalogue with VALIDATION", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Prueba" }));
      const snapshot = createDefaultSnapshot("Casa Prueba");
      const grid = snapshot.sections.find((section) => section.type === "ProductGrid");
      if (grid?.type === "ProductGrid") {
        grid.props.filter = "featured";
        grid.props.featuredProductIds = ["prod-not-in-catalogue"];
      }
      expectError(
        await gateway.saveRevision({ storeId: store.id, parentRevId: store.draftRevId, snapshot, message: "Foreign product" }),
        "VALIDATION",
      );
    });

    it("lists revisions newest first", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Prueba" }));
      const generated = expectOk(await gateway.generateStore({ storeId: store.id, prompt: "tecnologia", baseRevId: store.draftRevId }));
      const list = expectOk(await gateway.listRevisions(store.id));
      expect(list.map((revision) => revision.id)).toEqual([generated.revision.id, store.draftRevId]);
    });

    it("restores a revision by moving only the draft pointer", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Prueba" }));
      const published = expectOk(await gateway.publishRevision({ storeId: store.id, revisionId: store.draftRevId }));
      const generated = expectOk(await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId: store.draftRevId }));
      const restored = expectOk(await gateway.restoreRevision({ storeId: store.id, revisionId: store.draftRevId }));
      expect(restored.draftRevId).toBe(store.draftRevId);
      expect(restored.publishedRevId).toBe(published.publishedRevId);
      expect(generated.revision.id).not.toBe(restored.draftRevId);
    });

    it("publishes a revision by moving only the published pointer", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Prueba" }));
      const generated = expectOk(await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId: store.draftRevId }));
      const published = expectOk(await gateway.publishRevision({ storeId: store.id, revisionId: generated.revision.id }));
      expect(published.publishedRevId).toBe(generated.revision.id);
      expect(published.draftRevId).toBe(generated.revision.id);
    });

    it("hides unpublished stores from the public page with NOT_FOUND", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Privada" }));
      expectError(await gateway.getPublishedStore(store.slug), "NOT_FOUND");
      expectError(await gateway.getPublishedStore("no-such-store"), "NOT_FOUND");
    });

    it("publishes a store whose public response carries no cost, margin or supplier reference", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Publica" }));
      const imported = expectOk(await gateway.importCatalog(store.id));
      expect(imported.length).toBeGreaterThan(0);
      expect(imported[0]).toHaveProperty("cost");
      expectOk(await gateway.publishRevision({ storeId: store.id, revisionId: store.draftRevId }));

      const page = expectOk(await gateway.getPublishedStore(store.slug));
      expect(page.store.slug).toBe(store.slug);
      expect(page.products.length).toBe(imported.length);
      expectNoPrivateKeys(page);
    });

    it("computes the order total and margin from catalogue prices, ignoring client amounts", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Pedidos" }));
      const [product] = expectOk(await gateway.importCatalog(store.id));
      if (!product) throw new Error("catalogue is empty");
      const priced = expectOk(await gateway.updateProductPrice({ storeId: store.id, productId: product.id, price: 20000 }));
      expect(priced.price).toBe(20000);
      expectOk(await gateway.updateStoreSettings({ storeId: store.id, whatsappPhone: "573001112233" }));
      expectOk(await gateway.publishRevision({ storeId: store.id, revisionId: store.draftRevId }));

      const receipt = expectOk(
        await gateway.createOrder({
          requestId: crypto.randomUUID(),
          slug: store.slug,
          items: [{ productId: product.id, quantity: 3 }],
          customer: { name: "Ana Pérez", phone: "3001234567", address: "Calle 10 # 5-20", city: "Bogotá", notes: "" },
        }),
      );
      expect(receipt.total).toBe(60000);
      expect(receipt.currency).toBe(store.currency);
      expect(receipt.whatsappPhone).toBe("573001112233");
      expect(receipt.number).toMatch(/^ORD-\d{6,}$/);
      expectNoPrivateKeys(receipt);

      const orders = expectOk(await gateway.listOrders(store.id));
      const order = orders.find((candidate) => candidate.number === receipt.number);
      expect(order?.total).toBe(60000);
      expect(order?.margin).toBe((20000 - product.cost) * 3);
    });

    it("rejects an order with a product from another store and a client-supplied price", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Pedidos" }));
      expectOk(await gateway.publishRevision({ storeId: store.id, revisionId: store.draftRevId }));
      const customer = { name: "Ana Pérez", phone: "3001234567", address: "Calle 10 # 5-20", city: "Bogotá", notes: "" };
      expectError(
        await gateway.createOrder({ requestId: crypto.randomUUID(), slug: store.slug, items: [{ productId: "prod-foreign", quantity: 1 }], customer }),
        "VALIDATION",
      );
      const tampered = { requestId: crypto.randomUUID(), slug: store.slug, items: [{ productId: "prod-foreign", quantity: 1, unitPrice: 1 }], customer } as unknown as CreateOrderInput;
      expectError(await gateway.createOrder(tampered), "VALIDATION");
    });

    it("records an order once when it is sent again, even if its product is no longer sold", async () => {
      const { gateway, store, product } = await selling(factory());
      const order = { requestId: crypto.randomUUID(), slug: store.slug, items: [{ productId: product.id, quantity: 1 }], customer: CUSTOMER };
      const receipt = expectOk(await gateway.createOrder(order));
      expectOk(await gateway.updateProductPrice({ storeId: store.id, productId: product.id, price: 0 }));
      expect(expectOk(await gateway.createOrder(order))).toEqual(receipt);
      expect(expectOk(await gateway.listOrders(store.id))).toHaveLength(1);
    });

    it("keeps the same request id apart between stores", async () => {
      const requestId = crypto.randomUUID();
      for (const { gateway, store, product } of [await selling(factory()), await selling(factory())]) {
        expectOk(await gateway.createOrder({ requestId, slug: store.slug, items: [{ productId: product.id, quantity: 1 }], customer: CUSTOMER }));
        expect(expectOk(await gateway.listOrders(store.id))).toHaveLength(1);
      }
    });

    it("groups the orders of one phone into a customer, with the details of the latest", async () => {
      const { gateway, store, product } = await selling(factory());
      expect(expectOk(await gateway.listCustomers(store.id))).toEqual([]);
      const buy = async (customer: typeof CUSTOMER, quantity: number) =>
        expectOk(await gateway.createOrder({ requestId: crypto.randomUUID(), slug: store.slug, items: [{ productId: product.id, quantity }], customer }));
      await buy(CUSTOMER, 1);
      await buy({ ...CUSTOMER, name: "Luis Díaz", phone: "310 555 0000" }, 1);
      await buy({ ...CUSTOMER, phone: "+57 300 123 4567", address: "Carrera 7 # 1-1", city: "Cali" }, 2);

      const customers = expectOk(await gateway.listCustomers(store.id));
      expect(customers.map(({ name, city, orderCount, totalOrdered }) => ({ name, city, orderCount, totalOrdered }))).toEqual([
        { name: "Ana Pérez", city: "Cali", orderCount: 2, totalOrdered: product.price * 3 },
        { name: "Luis Díaz", city: "Bogotá", orderCount: 1, totalOrdered: product.price },
      ]);
      expect(customers.every((customer) => StoreCustomerSchema.safeParse(customer).success)).toBe(true);
      const [latest] = expectOk(await gateway.listOrders(store.id));
      expect(customers[0]?.lastOrderAt).toBe(latest?.createdAt);
    });

    it("rejects a negative price with VALIDATION", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Precio" }));
      const [product] = expectOk(await gateway.importCatalog(store.id));
      if (!product) throw new Error("catalogue is empty");
      expectError(await gateway.updateProductPrice({ storeId: store.id, productId: product.id, price: -1 }), "VALIDATION");
    });

    it("shows the store name in the Navbar of a new draft", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Prueba" }));
      const [draft] = expectOk(await gateway.listRevisions(store.id));
      const navbar = draft?.snapshot.sections.find((section) => section.type === "Navbar");
      expect(navbar?.type === "Navbar" ? navbar.props.storeName : null).toBe("Casa Prueba");
    });

    it("imports the catalogue with a price on every product", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Precio" }));
      const imported = expectOk(await gateway.importCatalog(store.id));
      expect(imported.filter((product) => product.price <= 0)).toEqual([]);
    });

    it("leaves an unpriced product out of the public store and refuses to sell it", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Precio" }));
      const [product] = expectOk(await gateway.importCatalog(store.id));
      if (!product) throw new Error("catalogue is empty");
      expectOk(await gateway.updateProductPrice({ storeId: store.id, productId: product.id, price: 0 }));
      expectOk(await gateway.publishRevision({ storeId: store.id, revisionId: store.draftRevId }));

      const page = expectOk(await gateway.getPublishedStore(store.slug));
      expect(page.products.map((item) => item.id)).not.toContain(product.id);
      expectError(await gateway.createOrder({ requestId: crypto.randomUUID(), slug: store.slug, items: [{ productId: product.id, quantity: 1 }], customer: CUSTOMER }), "VALIDATION");
      expect(expectOk(await gateway.listOrders(store.id))).toEqual([]);
    });

    it("keeps a product unpriced through generation and does not feature it", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Precio" }));
      const products = expectOk(await gateway.importCatalog(store.id));
      for (const product of products) {
        expectOk(await gateway.updateProductPrice({ storeId: store.id, productId: product.id, price: 0 }));
      }
      const generated = expectOk(await gateway.generateStore({ storeId: store.id, prompt: "perfumes", baseRevId: store.draftRevId }));
      expect(expectOk(await gateway.listProducts(store.id)).every((product) => product.price === 0)).toBe(true);
      const grid = generated.revision.snapshot.sections.find((section) => section.type === "ProductGrid");
      expect(grid?.type === "ProductGrid" ? grid.props.featuredProductIds : null).toEqual([]);
    });

    it("rejects an order whose total exceeds the money limit, and stores nothing", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Limite" }));
      const [product] = expectOk(await gateway.importCatalog(store.id));
      if (!product) throw new Error("catalogue is empty");
      expectOk(await gateway.updateProductPrice({ storeId: store.id, productId: product.id, price: MONEY_MAX_MINOR }));
      expectOk(await gateway.publishRevision({ storeId: store.id, revisionId: store.draftRevId }));
      expectError(await gateway.createOrder({ requestId: crypto.randomUUID(), slug: store.slug, items: [{ productId: product.id, quantity: 2 }], customer: CUSTOMER }), "VALIDATION");
      expect(expectOk(await gateway.listOrders(store.id))).toEqual([]);
      expect(expectOk(await gateway.getMyStore())?.id).toBe(store.id);
    });

    it("returns the same revision it later lists, for a long prompt", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Larga" }));
      const prompt = `${"a".repeat(108)} perfumes`;
      const generated = expectOk(await gateway.generateStore({ storeId: store.id, prompt, baseRevId: store.draftRevId }));
      const [latest] = expectOk(await gateway.listRevisions(store.id));
      expect(latest).toEqual(generated.revision);
    });

    it("sells a product of the merchant's own with a photo they uploaded", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Propia" }));
      const photo = expectOk(await gateway.uploadPhoto({ storeId: store.id, image: samplePhoto() }));
      expect(photo).toMatchObject({ storeId: store.id, width: 1200, height: 900 });
      expect(isPhotoId(photo.id)).toBe(true);
      expect(expectOk(await gateway.listPhotos(store.id))).toEqual([photo]);

      const own = { storeId: store.id, title: "Vela de soya", category: "Hogar", price: 30000, cost: 12000, assetId: photo.id };
      const product = expectOk(await gateway.createProduct(own));
      expect(product).toMatchObject(own);
      expectOk(await gateway.publishRevision({ storeId: store.id, revisionId: store.draftRevId }));
      const page = expectOk(await gateway.getPublishedStore(store.slug));
      expect(page.products).toEqual([{ id: product.id, storeId: store.id, title: own.title, category: own.category, price: own.price, assetId: photo.id }]);
      const items = [{ productId: product.id, quantity: 2 }];
      expect(expectOk(await gateway.createOrder({ requestId: crypto.randomUUID(), slug: store.slug, items, customer: CUSTOMER })).total).toBe(60000);

      // The supplier catalogue does not touch it.
      expect(expectOk(await gateway.importCatalog(store.id))).toContainEqual(product);
    });

    it("shows a photo of the store in a product, in the banner and in a layer, and refuses the photo of another store", async () => {
      const other = await signedIn(factory());
      const foreignStore = expectOk(await other.createStore({ name: "Casa Ajena" }));
      const foreign = expectOk(await other.uploadPhoto({ storeId: foreignStore.id, image: samplePhoto() }));

      const { gateway, store, product } = await selling(factory());
      const photo = expectOk(await gateway.uploadPhoto({ storeId: store.id, image: samplePhoto() }));
      const change = (assetId: typeof photo.id) => gateway.updateProductPhoto({ storeId: store.id, productId: product.id, assetId });
      const save = (assetId: typeof photo.id) => {
        const snapshot = createDefaultSnapshot("Casa Prueba");
        for (const section of snapshot.sections) if (section.type === "HeroBanner") section.props.assetId = assetId;
        return gateway.saveRevision({ storeId: store.id, parentRevId: store.draftRevId, snapshot, message: "Photo" });
      };
      const saveLayer = (assetId: typeof photo.id, parentRevId = store.draftRevId) => {
        const snapshot = createDefaultSnapshot("Casa Prueba");
        const layer: Layer = { id: "photo", kind: "image", assetId, at: { col: 1, row: 1, w: 6, h: 8 } };
        snapshot.sections.splice(1, 0, { id: "layers", type: "Composition", props: { rows: 8, background: "background", layers: [layer] } });
        return gateway.saveRevision({ storeId: store.id, parentRevId, snapshot, message: "Photo" });
      };
      expectError(await change(foreign.id), "VALIDATION");
      expectError(await save(foreign.id), "VALIDATION");
      expectError(await saveLayer(foreign.id), "VALIDATION");
      const { title, category, price, cost } = product;
      expectError(await gateway.createProduct({ storeId: store.id, title, category, price, cost, assetId: foreign.id }), "VALIDATION");
      expect(expectOk(await change(photo.id)).assetId).toBe(photo.id);
      const banner = expectOk(await save(photo.id));
      expectOk(await saveLayer(photo.id, banner.id));
    });

    it("refuses a file that is not a picture, whatever its type says", async () => {
      const gateway = await signedIn(factory());
      const store = expectOk(await gateway.createStore({ name: "Casa Propia" }));
      const image = new Blob(["<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>"], { type: "image/webp" });
      expectError(await gateway.uploadPhoto({ storeId: store.id, image }), "VALIDATION");
      expect(expectOk(await gateway.listPhotos(store.id))).toEqual([]);
    });

    it("accepts a password reset request for any well-formed email", async () => {
      const gateway = factory();
      expectOk(await gateway.requestPasswordReset({ email: "nobody@example.test" }));
      expectOk(await gateway.requestPasswordReset({ email: "nobody@example.test", language: "es" }));
    });

    it("sets no password without a valid token", async () => {
      const gateway = factory();
      expectError(await gateway.resetPassword({ token: "made-up", newPassword: PASSWORD }), "NOT_FOUND");
      expectError(await gateway.resetPassword({ token: "made-up", newPassword: "short" }), "VALIDATION");
      expectError(await gateway.resetPassword({ token: "", newPassword: PASSWORD }), "VALIDATION");
    });
  });
}

// A signed-in merchant with a published store and a product to sell.
async function selling(signedOut: StorefrontGateway) {
  const gateway = await signedIn(signedOut);
  const store = expectOk(await gateway.createStore({ name: "Casa Clientes" }));
  const [product] = expectOk(await gateway.importCatalog(store.id));
  if (!product) throw new Error("catalogue is empty");
  expectOk(await gateway.publishRevision({ storeId: store.id, revisionId: store.draftRevId }));
  return { gateway, store, product };
}

function expectOk<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(`expected ok, got ${result.error.code}`);
  return result.data;
}

function expectError(result: Result<unknown>, code: string): void {
  expect(result.ok).toBe(false);
  if (result.ok) return;
  expect(result.error.code).toBe(code);
}

function uniqueEmail(): string {
  return `user-${globalThis.crypto.randomUUID()}@example.test`;
}

async function signedIn(gateway: StorefrontGateway): Promise<StorefrontGateway> {
  expectOk(await gateway.signUp({ email: uniqueEmail(), password: PASSWORD }));
  return gateway;
}

async function createStoreAs(gateway: StorefrontGateway, name: string) {
  await signedIn(gateway);
  return gateway.createStore({ name });
}

function expectNoPrivateKeys(value: unknown, path = "$"): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => expectNoPrivateKeys(item, `${path}[${index}]`));
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      expect(PRIVATE_KEYS, `${path}.${key}`).not.toContain(key);
      expectNoPrivateKeys(child, `${path}.${key}`);
    }
  }
}

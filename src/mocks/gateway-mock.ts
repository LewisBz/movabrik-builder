import {
  CreateOrderInputSchema,
  CreateProductSchema,
  CreateStoreSchema,
  CredentialsSchema,
  GenerateStoreSchema,
  MAX_PHOTOS_PER_STORE,
  MONEY_MAX_MINOR,
  NewPasswordSchema,
  PasswordResetSchema,
  ProposeEditsSchema,
  RevisionRefSchema,
  SaveRevisionSchema,
  SignUpSchema,
  UpdateProductPhotoSchema,
  UpdateProductPriceSchema,
  UpdateStoreSettingsSchema,
  createDefaultSnapshot,
  inspectPhoto,
  isPhotoId,
  phoneKey,
  summarizeDiff,
  toPublicProduct,
  validateSnapshot,
  type CreateOrderInput,
  type ErrorCode,
  type GatewayError,
  type GatewayOperation,
  type Order,
  type OrderReceipt,
  type Photo,
  type Product,
  type PublicStore,
  type PublishedStore,
  type Result,
  type Session,
  type Store,
  type StoreCustomer,
  type StoreRevision,
  type StorefrontGateway,
} from "@/contract";
import { MOCK_STORAGE_KEY, SUPPLIER_CATALOG, suggestPrice, type SupplierItem } from "./fixtures";
import { suggestEdits } from "./assistant";
import { generateSnapshot } from "./generation";
import { createFixtureState, digestPassword, MockStateSchema, type MockState, type StoreRecord } from "./state";

export interface MockStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function createMemoryStorage(): MockStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

export type MockFailures = Partial<Record<GatewayOperation, GatewayError>>;

export interface MockGatewayOptions {
  readonly storage?: MockStorage;
  readonly latencyMs?: number;
  readonly now?: () => Date;
  readonly createId?: () => string;
  // Read on every call, so a test may change it after creating the gateway.
  readonly failures?: MockFailures;
  // Replaces the deterministic generator, so a test can return invalid output.
  readonly generator?: (prompt: string) => unknown;
}

export const PROMPT_LIMIT = 30;
const PROMPT_WINDOW_MS = 60 * 60 * 1000;
const CURRENCY = "COP";
const MAX_REVISION_MESSAGE = 120;

export function createMockGateway(options: MockGatewayOptions = {}): StorefrontGateway {
  const storage = options.storage ?? createMemoryStorage();
  const latencyMs = options.latencyMs ?? 0;
  const now = options.now ?? (() => new Date());
  const createId = options.createId ?? (() => globalThis.crypto.randomUUID());
  // Reloaded by every call: another gateway may have written to the same storage.
  let state: MockState;

  async function call<T>(operation: GatewayOperation, body: () => Result<T>): Promise<Result<T>> {
    await wait(latencyMs);
    const forced = options.failures?.[operation];
    if (forced) return { ok: false, error: forced };
    try {
      const raw = storage.getItem(MOCK_STORAGE_KEY);
      state = (raw === null ? null : parseState(raw)) ?? createFixtureState();
      const result = body();
      if (!result.ok) return result;
      const next = JSON.stringify(state);
      if (next !== raw) {
        // A state that cannot be loaded again would be replaced by the fixtures.
        if (!parseState(next)) return fail("VALIDATION");
        storage.setItem(MOCK_STORAGE_KEY, next);
      }
      return result;
    } catch {
      return fail("UNKNOWN");
    }
  }

  function ownStore(userId: string, storeId: string): StoreRecord | undefined {
    return state.stores.find((record) => record.ownerId === userId && record.store.id === storeId);
  }

  function productsOf(storeId: string): Product[] {
    return state.products.filter((product) => product.storeId === storeId);
  }

  function photoIdsIn(storeId: string): string[] {
    return state.photos.filter((photo) => photo.storeId === storeId).map((photo) => photo.id);
  }

  function canShow(storeId: string, assetId: string): boolean {
    return !isPhotoId(assetId) || photoIdsIn(storeId).includes(assetId);
  }

  function addProduct(storeId: string, item: SupplierItem): void {
    state.products.push({
      id: createId(),
      storeId,
      title: item.title,
      category: item.category,
      price: suggestPrice(item.cost),
      cost: item.cost,
      assetId: item.assetId,
      supplierRef: item.supplierRef,
    });
  }

  function pruneHistory(nowMs: number): void {
    state.promptLog = state.promptLog.filter((entry) => nowMs - Date.parse(entry.at) < PROMPT_WINDOW_MS);
  }

  // One use of the assistant, for a whole store or for one change.
  function countPrompt(userId: string): Result<null> {
    const nowMs = now().getTime();
    pruneHistory(nowMs);
    const mine = state.promptLog.filter((entry) => entry.userId === userId);
    if (mine.length >= PROMPT_LIMIT) {
      const oldest = Math.min(...mine.map((entry) => Date.parse(entry.at)));
      return fail("RATE_LIMITED", Math.ceil((oldest + PROMPT_WINDOW_MS - nowMs) / 1000));
    }
    state.promptLog.push({ userId, at: now().toISOString() });
    return ok(null);
  }

  function commitRevision(
    record: StoreRecord,
    input: { readonly authorType: StoreRevision["authorType"]; readonly message: string; readonly snapshot: StoreRevision["snapshot"]; readonly parentRevId: string | null },
  ): StoreRevision {
    const parent = input.parentRevId === null ? undefined : state.revisions.find((rev) => rev.id === input.parentRevId);
    const revision: StoreRevision = {
      id: createId(),
      storeId: record.store.id,
      parentRevId: input.parentRevId,
      authorType: input.authorType,
      message: input.message,
      diffSummary: summarizeDiff(parent ? parent.snapshot : null, input.snapshot),
      snapshot: input.snapshot,
      createdAt: now().toISOString(),
    };
    state.revisions.push(revision);
    record.store.draftRevId = revision.id;
    return revision;
  }

  function createStoreRecord(ownerId: string, name: string): StoreRecord {
    const storeId = createId();
    const store: Store = {
      id: storeId,
      slug: makeSlug(name, createId),
      name,
      currency: CURRENCY,
      whatsappPhone: null,
      draftRevId: storeId,
      publishedRevId: null,
    };
    const record: StoreRecord = { store, ownerId };
    state.stores.push(record);
    commitRevision(record, {
      authorType: "MANUAL",
      message: "Initial draft",
      snapshot: createDefaultSnapshot(name),
      parentRevId: null,
    });
    return record;
  }

  return {
    async getSession() {
      return call("getSession", () => ok(state.session));
    },

    async signUp(input) {
      return call("signUp", () => {
        const parsed = SignUpSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        if (state.users.some((user) => user.email === parsed.data.email)) return fail("CONFLICT");
        const userId = createId();
        state.users.push({ id: userId, email: parsed.data.email, passwordDigest: digestPassword(parsed.data.password) });
        state.session = { userId, email: parsed.data.email, isDemo: false };
        return ok(state.session);
      });
    },

    async signIn(input) {
      return call("signIn", () => {
        const parsed = CredentialsSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        const digest = digestPassword(parsed.data.password);
        const user = state.users.find((candidate) => candidate.email === parsed.data.email && candidate.passwordDigest === digest);
        if (!user) return fail("UNAUTHENTICATED");
        state.session = { userId: user.id, email: user.email, isDemo: false };
        return ok(state.session);
      });
    },

    async signOut() {
      return call("signOut", () => {
        state.session = null;
        return ok(null);
      });
    },

    async requestPasswordReset(input) {
      return call("requestPasswordReset", () => {
        const parsed = PasswordResetSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        // Always succeeds, so the answer never reveals which emails exist.
        return ok(null);
      });
    },

    async resetPassword(input) {
      // No email leaves the simulation, so no token exists.
      return call("resetPassword", () => fail(NewPasswordSchema.safeParse(input).success ? "NOT_FOUND" : "VALIDATION"));
    },

    async startDemo() {
      return call("startDemo", () => {
        const userId = createId();
        const session: Session = { userId, email: null, isDemo: true };
        state.session = session;
        const record = createStoreRecord(userId, "Demo store");
        for (const item of SUPPLIER_CATALOG) addProduct(record.store.id, item);
        return ok({ session, storeId: record.store.id });
      });
    },

    async getMyStore() {
      return call("getMyStore", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        const record = state.stores.find((candidate) => candidate.ownerId === userId);
        return ok<Store | null>(record?.store ?? null);
      });
    },

    async createStore(input) {
      return call("createStore", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        const parsed = CreateStoreSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        if (state.stores.some((candidate) => candidate.ownerId === userId)) return fail("CONFLICT");
        const record = createStoreRecord(userId, parsed.data.name);
        return ok(record.store);
      });
    },

    async updateStoreSettings(input) {
      return call("updateStoreSettings", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        const parsed = UpdateStoreSettingsSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        const record = ownStore(userId, parsed.data.storeId);
        if (!record) return fail("NOT_FOUND");
        if (parsed.data.name !== undefined) record.store.name = parsed.data.name;
        if (parsed.data.whatsappPhone !== undefined) record.store.whatsappPhone = parsed.data.whatsappPhone;
        return ok(record.store);
      });
    },

    async generateStore(input) {
      return call("generateStore", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        const parsed = GenerateStoreSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        const record = ownStore(userId, parsed.data.storeId);
        if (!record) return fail("NOT_FOUND");
        if (record.store.draftRevId !== parsed.data.baseRevId) return fail("CONFLICT");

        const allowed = countPrompt(userId);
        if (!allowed.ok) return allowed;

        const products = productsOf(record.store.id);
        const candidate = options.generator
          ? options.generator(parsed.data.prompt)
          : generateSnapshot({ prompt: parsed.data.prompt, storeName: record.store.name, products: products.filter(isPriced) });
        const checked = validateSnapshot(
          candidate,
          products.map((product) => product.id),
          photoIdsIn(record.store.id),
        );
        const usedFallback = !checked.ok;
        const snapshot = checked.ok ? checked.data : createDefaultSnapshot(record.store.name);
        const revision = commitRevision(record, {
          authorType: "AI",
          message: `Generated: ${parsed.data.prompt}`.slice(0, MAX_REVISION_MESSAGE).trim(),
          snapshot,
          parentRevId: parsed.data.baseRevId,
        });
        return ok({ revision, usedFallback });
      });
    },

    async proposeEdits(input) {
      return call("proposeEdits", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        const parsed = ProposeEditsSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        if (!ownStore(userId, parsed.data.storeId)) return fail("NOT_FOUND");
        const allowed = countPrompt(userId);
        return allowed.ok ? ok(suggestEdits(parsed.data)) : allowed;
      });
    },

    async saveRevision(input) {
      return call("saveRevision", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        const parsed = SaveRevisionSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        const record = ownStore(userId, parsed.data.storeId);
        if (!record) return fail("NOT_FOUND");
        const checked = validateSnapshot(parsed.data.snapshot, productsOf(record.store.id).map((product) => product.id), photoIdsIn(record.store.id));
        if (!checked.ok) return fail("VALIDATION");
        if (record.store.draftRevId !== parsed.data.parentRevId) return fail("CONFLICT");
        const revision = commitRevision(record, {
          authorType: "MANUAL",
          message: parsed.data.message,
          snapshot: checked.data,
          parentRevId: parsed.data.parentRevId,
        });
        return ok(revision);
      });
    },

    async listRevisions(storeId) {
      return call("listRevisions", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        if (!ownStore(userId, storeId)) return fail("NOT_FOUND");
        return ok(state.revisions.filter((revision) => revision.storeId === storeId).reverse());
      });
    },

    async restoreRevision(input) {
      return call("restoreRevision", () => moveRevisionPointer(input, "draftRevId"));
    },

    async publishRevision(input) {
      return call("publishRevision", () => moveRevisionPointer(input, "publishedRevId"));
    },

    async listProducts(storeId) {
      return call("listProducts", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        if (!ownStore(userId, storeId)) return fail("NOT_FOUND");
        return ok(productsOf(storeId));
      });
    },

    async importCatalog(storeId) {
      return call("importCatalog", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        if (!ownStore(userId, storeId)) return fail("NOT_FOUND");
        const existing = new Set(productsOf(storeId).map((product) => product.supplierRef));
        for (const item of SUPPLIER_CATALOG) {
          if (existing.has(item.supplierRef)) continue;
          addProduct(storeId, item);
        }
        return ok(productsOf(storeId));
      });
    },

    async updateProductPrice(input) {
      return call("updateProductPrice", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        const parsed = UpdateProductPriceSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        if (!ownStore(userId, parsed.data.storeId)) return fail("NOT_FOUND");
        const product = state.products.find(
          (candidate) => candidate.id === parsed.data.productId && candidate.storeId === parsed.data.storeId,
        );
        if (!product) return fail("NOT_FOUND");
        product.price = parsed.data.price;
        return ok(product);
      });
    },

    async createProduct(input) {
      return call("createProduct", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        const parsed = CreateProductSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        if (!ownStore(userId, parsed.data.storeId)) return fail("NOT_FOUND");
        if (!canShow(parsed.data.storeId, parsed.data.assetId)) return fail("VALIDATION");
        const id = createId();
        const product: Product = { id, ...parsed.data, supplierRef: `own:${id}` };
        state.products.push(product);
        return ok(product);
      });
    },

    async updateProductPhoto(input) {
      return call("updateProductPhoto", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        const parsed = UpdateProductPhotoSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        const { storeId, productId, assetId } = parsed.data;
        if (!ownStore(userId, storeId)) return fail("NOT_FOUND");
        if (!canShow(storeId, assetId)) return fail("VALIDATION");
        const product = productsOf(storeId).find((candidate) => candidate.id === productId);
        if (!product) return fail("NOT_FOUND");
        product.assetId = assetId;
        return ok(product);
      });
    },

    async uploadPhoto({ storeId, image }) {
      const bytes = new Uint8Array(await image.arrayBuffer());
      return call("uploadPhoto", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        if (!ownStore(userId, storeId)) return fail("NOT_FOUND");
        const file = inspectPhoto(bytes);
        if (!file) return fail("VALIDATION");
        if (photoIdsIn(storeId).length >= MAX_PHOTOS_PER_STORE) return fail("CONFLICT");
        const id = `photo-${globalThis.crypto.randomUUID().replaceAll("-", "")}` as const;
        const photo: Photo = { id, storeId, width: file.width, height: file.height, createdAt: now().toISOString() };
        state.photos.push(photo);
        return ok(photo);
      });
    },

    async listPhotos(storeId) {
      return call("listPhotos", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        if (!ownStore(userId, storeId)) return fail("NOT_FOUND");
        return ok(state.photos.filter((photo) => photo.storeId === storeId).reverse());
      });
    },

    async getPublishedStore(slug) {
      return call("getPublishedStore", () => {
        const record = state.stores.find((candidate) => candidate.store.slug === slug);
        const publishedId = record?.store.publishedRevId;
        if (!record || !publishedId) return fail("NOT_FOUND");
        const revision = state.revisions.find((candidate) => candidate.id === publishedId);
        if (!revision) return fail("NOT_FOUND");
        const store: PublicStore = {
          slug: record.store.slug,
          name: record.store.name,
          currency: record.store.currency,
          whatsappPhone: record.store.whatsappPhone,
        };
        const published: PublishedStore = {
          store,
          snapshot: revision.snapshot,
          products: productsOf(record.store.id).filter(isPriced).map(toPublicProduct),
        };
        return ok(published);
      });
    },

    async createOrder(input) {
      return call("createOrder", () => {
        const parsed = CreateOrderInputSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        const record = state.stores.find((candidate) => candidate.store.slug === parsed.data.slug);
        if (!record || record.store.publishedRevId === null) return fail("NOT_FOUND");
        const { id: storeId, currency, whatsappPhone } = record.store;
        const receipt = ({ number, total }: Order): Result<OrderReceipt> => ok({ number, total, currency, whatsappPhone });
        const sent = state.orderRequests.filter((request) => request.requestId === parsed.data.requestId);
        const earlier = state.orders.find((order) => order.storeId === storeId && sent.some(({ orderId }) => orderId === order.id));
        if (earlier) return receipt(earlier);
        const priced = buildOrder(storeId, parsed.data);
        if (!priced) return fail("VALIDATION");
        state.orderSequence += 1;
        const number = `ORD-${String(state.orderSequence).padStart(6, "0")}`;
        const order: Order = { ...priced, number, createdAt: now().toISOString() };
        state.orders.push(order);
        state.orderRequests.push({ requestId: parsed.data.requestId, orderId: order.id });
        return receipt(order);
      });
    },

    async listOrders(storeId) {
      return call("listOrders", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        if (!ownStore(userId, storeId)) return fail("NOT_FOUND");
        const orders: Order[] = state.orders.filter((order) => order.storeId === storeId).reverse();
        return ok(orders);
      });
    },

    async listCustomers(storeId) {
      return call("listCustomers", () => {
        const userId = state.session?.userId;
        if (!userId) return fail("UNAUTHENTICATED");
        const record = ownStore(userId, storeId);
        if (!record) return fail("NOT_FOUND");
        // Oldest first, so the first order names the customer and the latest one sets the details.
        const customers = new Map<string, StoreCustomer>();
        for (const order of state.orders.filter((candidate) => candidate.storeId === storeId)) {
          const key = phoneKey(order.customer.phone, record.store.currency);
          const known = customers.get(key);
          customers.delete(key);
          customers.set(key, {
            id: known?.id ?? order.id,
            name: order.customer.name,
            phone: order.customer.phone,
            address: order.customer.address,
            city: order.customer.city,
            orderCount: (known?.orderCount ?? 0) + 1,
            totalOrdered: (known?.totalOrdered ?? 0) + order.total,
            lastOrderAt: order.createdAt,
          });
        }
        return ok([...customers.values()].reverse());
      });
    },
  };

  function moveRevisionPointer(
    input: unknown,
    pointer: "draftRevId" | "publishedRevId",
  ): Result<Store> {
    const userId = state.session?.userId;
    if (!userId) return fail("UNAUTHENTICATED");
    const parsed = RevisionRefSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION");
    const record = ownStore(userId, parsed.data.storeId);
    if (!record) return fail("NOT_FOUND");
    const exists = state.revisions.some(
      (revision) => revision.id === parsed.data.revisionId && revision.storeId === parsed.data.storeId,
    );
    if (!exists) return fail("NOT_FOUND");
    record.store[pointer] = parsed.data.revisionId;
    return ok(record.store);
  }

  function buildOrder(storeId: string, input: CreateOrderInput): Omit<Order, "number" | "createdAt"> | null {
    const items: Order["items"] = [];
    for (const line of input.items) {
      const product = productsOf(storeId).find((candidate) => candidate.id === line.productId);
      if (!product || !isPriced(product)) return null;
      items.push({
        productId: product.id,
        title: product.title,
        quantity: line.quantity,
        unitPrice: product.price,
        unitCost: product.cost,
      });
    }
    const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const margin = items.reduce((sum, item) => sum + (item.unitPrice - item.unitCost) * item.quantity, 0);
    if (total > MONEY_MAX_MINOR) return null;
    return {
      id: createId(),
      storeId,
      items,
      total,
      margin,
      customer: input.customer,
      status: "NEW",
    };
  }
}

function isPriced(product: Product): boolean {
  return product.price > 0;
}

function ok<T>(data: T): Result<T> {
  return { ok: true, data: structuredClone(data) };
}

function fail(code: ErrorCode, retryAfter?: number): Result<never> {
  return { ok: false, error: retryAfter === undefined ? { code } : { code, retryAfter } };
}

function wait(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseState(raw: string): MockState | null {
  try {
    const parsed = MockStateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function makeSlug(name: string, createId: () => string): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "") || "store";
  const suffix = createId().replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 8) || "store";
  return `${base}-${suffix}`;
}

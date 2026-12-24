import { GenerateStoreSchema, LIMITS, UpdateProductPriceSchema, type Result, type StorefrontGateway } from "@/contract";
import { createCatalog } from "@/server/modules/catalog";
import { generateDraft, type SnapshotGenerator } from "@/server/modules/generation";
import { createIdentity, type CookieJar, type IdentityProvider } from "@/server/modules/identity";
import { createOrders } from "@/server/modules/orders";
import { createStores } from "@/server/modules/stores";
import type { Database } from "@/server/shared/database";
import type { OwnedStore } from "@/server/shared/owned-store";
import { RATE_LIMITS, consume, type RateLimit } from "@/server/shared/rate-limit";
import { fail, ok } from "@/server/shared/result";

export interface GatewayDeps {
  readonly db: Database;
  readonly identity: IdentityProvider;
  readonly generator: SnapshotGenerator;
  readonly cookies: CookieJar;
  // Groups the uses of visitors who are not signed in.
  readonly clientAddress: string;
  readonly passwordResetUrl: string;
  // Called with the slug of a store whose public page may have changed.
  readonly onPublicChange: (slug: string) => void;
}

// The application layer: it joins the modules into the operations of the contract. Modules never call each
// other. What one needs from another is passed in here, and here is where sessions and limits are applied.
export function createGateway(deps: GatewayDeps): StorefrontGateway {
  const { db, generator, clientAddress, onPublicChange } = deps;
  const identity = createIdentity({ provider: deps.identity, cookies: deps.cookies, passwordResetUrl: deps.passwordResetUrl });
  const catalog = createCatalog({ db });
  const stores = createStores({ db, listProductIds: catalog.listIds });
  const orders = createOrders({ db, findOpenShop: stores.findPublished, findSellable: catalog.findSellable });

  async function asUser<T>(work: (userId: string) => Promise<Result<T>>): Promise<Result<T>> {
    const userId = await identity.requireUserId();
    return userId.ok ? work(userId.data) : userId;
  }

  function asOwner<T>(storeId: string, work: (store: OwnedStore) => Promise<Result<T>>): Promise<Result<T>> {
    return asUser(async (userId) => {
      const store = await stores.authorize(userId, storeId);
      return store.ok ? work(store.data) : store;
    });
  }

  async function limited<T>(limit: RateLimit, subject: string, work: () => Promise<Result<T>>): Promise<Result<T>> {
    const allowed = await consume(db, limit, subject);
    return allowed.ok ? work() : allowed;
  }

  // Refreshes the public page after a change that succeeded, and only when visitors can see the store.
  function announce(store: Pick<OwnedStore, "slug" | "publishedRevId">): void {
    if (store.publishedRevId !== null) onPublicChange(store.slug);
  }

  return guarded({
    getSession: () => identity.getSession(),
    signUp: (input) => limited(RATE_LIMITS.signUp, clientAddress, () => identity.signUp(input)),
    signIn: (input) => limited(RATE_LIMITS.signIn, clientAddress, () => identity.signIn(input)),
    signOut: () => identity.signOut(),
    requestPasswordReset: (input) =>
      limited(RATE_LIMITS.passwordReset, clientAddress, () => identity.requestPasswordReset(input)),

    startDemo: () =>
      limited(RATE_LIMITS.demo, clientAddress, async () => {
        const demo = await identity.createDemoUser();
        if (!demo.ok) return demo;
        const store = await stores.create(demo.data.session.userId, { name: "Demo store" });
        if (!store.ok) return store;
        const products = await catalog.importAll(store.data.id);
        if (!products.ok) return products;
        demo.data.establish();
        return ok({ session: demo.data.session, storeId: store.data.id });
      }),

    getMyStore: () => asUser((userId) => stores.findMine(userId)),
    createStore: (input) => asUser((userId) => stores.create(userId, input)),
    updateStoreSettings: (input) =>
      asUser(async (userId) => {
        const updated = await stores.updateSettings(userId, input);
        if (updated.ok) announce(updated.data);
        return updated;
      }),

    generateStore: (input) =>
      asUser(async (userId) => {
        const parsed = GenerateStoreSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        const { storeId, prompt, baseRevId } = parsed.data;
        const store = await stores.authorize(userId, storeId);
        if (!store.ok) return store;
        // Checked before the prompt is counted, so a stale editor does not use up the limit.
        if (store.data.draftRevId !== baseRevId) return fail("CONFLICT");
        return limited(RATE_LIMITS.prompt, userId, async () => {
          const products = await catalog.list(store.data.id);
          if (!products.ok) return products;
          // Outside any transaction, because a model can take many seconds. Saving checks the draft again.
          const draft = await generateDraft(generator, { prompt, storeName: store.data.name, products: products.data });
          const message = `Generated: ${prompt}`.slice(0, LIMITS.revisionMessage.max).trim();
          const revision = await stores.saveRevision(
            userId,
            { storeId, parentRevId: baseRevId, snapshot: draft.snapshot, message },
            "AI",
          );
          return revision.ok ? ok({ revision: revision.data, usedFallback: draft.usedFallback }) : revision;
        });
      }),

    saveRevision: (input) => asUser((userId) => stores.saveRevision(userId, input)),
    listRevisions: (storeId) => asOwner(storeId, (store) => stores.listRevisions(store.id)),
    restoreRevision: (input) => asUser((userId) => stores.restoreRevision(userId, input)),
    publishRevision: (input) =>
      asUser(async (userId) => {
        const published = await stores.publishRevision(userId, input);
        if (published.ok) announce(published.data);
        return published;
      }),

    listProducts: (storeId) => asOwner(storeId, (store) => catalog.list(store.id)),
    importCatalog: (storeId) =>
      asOwner(storeId, async (store) => {
        const imported = await catalog.importAll(store.id);
        if (imported.ok) announce(store);
        return imported;
      }),
    updateProductPrice: (input) =>
      asUser(async (userId) => {
        const parsed = UpdateProductPriceSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        const { storeId, productId, price } = parsed.data;
        const store = await stores.authorize(userId, storeId);
        if (!store.ok) return store;
        const updated = await catalog.updatePrice(store.data.id, productId, price);
        if (updated.ok) announce(store.data);
        return updated;
      }),

    async getPublishedStore(slug) {
      const published = await stores.findPublished(slug);
      if (!published) return fail("NOT_FOUND");
      const { storeId, snapshot, name, currency, whatsappPhone } = published;
      return ok({
        store: { slug: published.slug, name, currency, whatsappPhone },
        snapshot,
        products: await catalog.listPublic(storeId),
      });
    },
    createOrder: (input) => limited(RATE_LIMITS.order, clientAddress, () => orders.create(input)),
    listOrders: (storeId) => asOwner(storeId, (store) => orders.list(store.id)),
  });
}

// Callers only ever handle Result values. The cause goes to the server log, never to the browser.
function guarded(gateway: StorefrontGateway): StorefrontGateway {
  const entries = Object.entries(gateway).map(([operation, run]) => [
    operation,
    async (input: never) => {
      try {
        return await (run as (input: never) => Promise<Result<unknown>>)(input);
      } catch (error) {
        console.error("gateway operation failed", { operation, message: error instanceof Error ? error.message : String(error) });
        return fail("UNKNOWN");
      }
    },
  ]);
  return Object.fromEntries(entries) as StorefrontGateway;
}

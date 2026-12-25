import {
  CreateOrderInputSchema,
  CreateProductSchema,
  CreateStoreSchema,
  GenerateStoreSchema,
  LIMITS,
  ProposeEditsSchema,
  UpdateProductPhotoSchema,
  UpdateProductPriceSchema,
  type Language,
  type Product,
  type ProposedEdits,
  type Result,
  type StorefrontGateway,
} from "@/contract";
import { applyStoreEdits } from "@/features/builder/store-edits";
import { createCatalog } from "@/server/modules/catalog";
import {
  generateDraft,
  proposeEdits,
  type EditAssistant,
  type EditCheck,
  type EditRequest,
  type GeneratedDraft,
  type SnapshotGenerator,
} from "@/server/modules/generation";
import { createIdentity, type CookieJar, type IdentityProvider } from "@/server/modules/identity";
import { createOrders } from "@/server/modules/orders";
import { createOrganizations } from "@/server/modules/organizations";
import { createPhotos, type PhotoStorage } from "@/server/modules/photos";
import { createStores, findOrganizationAt, type PublishedRevision } from "@/server/modules/stores";
import type { Databases } from "@/server/shared/database";
import type { OrganizationId } from "@/server/shared/organization";
import type { OwnedStore } from "@/server/shared/owned-store";
import { RATE_LIMITS, consume, type RateLimit } from "@/server/shared/rate-limit";
import { fail, ok } from "@/server/shared/result";
import { checkEditsOn } from "./check-edits";

export interface GatewayDeps {
  readonly databases: Databases;
  readonly identity: IdentityProvider;
  readonly generator: SnapshotGenerator;
  readonly assistant: EditAssistant;
  readonly photoStorage: PhotoStorage;
  readonly cookies: CookieJar;
  // Groups the uses of visitors who are not signed in.
  readonly clientAddress: string;
  readonly passwordResetUrl: (language: Language) => string;
  // Called with the slug of a store whose public page may have changed.
  readonly onPublicChange: (slug: string) => void;
}

// The application layer: it joins the modules into the operations of the contract. Modules never call each
// other. What one needs from another is passed in here, and here is where sessions, organizations and limits apply.
export function createGateway(deps: GatewayDeps): StorefrontGateway {
  const { databases, generator, assistant, clientAddress, onPublicChange } = deps;
  const identity = createIdentity({ provider: deps.identity, cookies: deps.cookies, passwordResetUrl: deps.passwordResetUrl });
  const organizations = createOrganizations({ db: databases.platform });

  // The modules of one organization. Their database shows them that organization only.
  function workspaceOf(organizationId: OrganizationId) {
    const db = databases.forOrganization(organizationId);
    const photos = createPhotos({ db, storage: deps.photoStorage });
    const catalog = createCatalog({ db, hasPhoto: photos.has });
    return {
      organizationId,
      catalog,
      photos,
      stores: createStores({ db, listProductIds: catalog.listIds, listPhotoIds: photos.listIds }),
      orders: createOrders({ db, findSellable: catalog.findSellable }),
    };
  }
  type Workspace = ReturnType<typeof workspaceOf>;

  async function asUser<T>(work: (userId: string) => Promise<Result<T>>): Promise<Result<T>> {
    const userId = await identity.requireUserId();
    return userId.ok ? work(userId.data) : userId;
  }

  // Someone without an organization has no store either, so whatever they ask for does not exist.
  function asMember<T>(work: (workspace: Workspace) => Promise<Result<T>>): Promise<Result<T>> {
    return asUser(async (userId) => {
      const organizationId = await organizations.findFor(userId);
      return organizationId ? work(workspaceOf(organizationId)) : fail("NOT_FOUND");
    });
  }

  function withStore<T>(storeId: string, work: (store: OwnedStore, workspace: Workspace) => Promise<Result<T>>): Promise<Result<T>> {
    return asMember(async (workspace) => {
      const store = await workspace.stores.authorize(storeId);
      return store.ok ? work(store.data, workspace) : store;
    });
  }

  // For visitors: the address says which organization the request is about.
  async function atAddress<T>(
    slug: string,
    work: (shop: PublishedRevision, workspace: Workspace) => Promise<Result<T>>,
  ): Promise<Result<T>> {
    const organizationId = await findOrganizationAt(databases.forAddress(slug), slug);
    if (!organizationId) return fail("NOT_FOUND");
    const workspace = workspaceOf(organizationId);
    const shop = await workspace.stores.findPublished(slug);
    return shop ? work(shop, workspace) : fail("NOT_FOUND");
  }

  async function limited<T>(limit: RateLimit, subject: string, work: () => Promise<Result<T>>): Promise<Result<T>> {
    const allowed = await consume(databases.platform, limit, subject);
    return allowed.ok ? work() : allowed;
  }

  // Counted before asking, because an answer that nobody uses costs the same.
  function askAssistant(organizationId: OrganizationId, request: Omit<EditRequest, "issues">, check: EditCheck): Promise<Result<ProposedEdits>> {
    const ask = () => proposeEdits(assistant, request, check);
    if (!assistant.costsMoney) return ask();
    return limited(RATE_LIMITS.modelBusiness, organizationId, () => limited(RATE_LIMITS.modelPlatform, "everyone", ask));
  }

  // A store always comes out of here. The template is chosen without a model, and a model makes it the store of this
  // business. When it cannot, or the limit of the day is reached, the template is what the owner gets.
  async function buildDraft(
    organizationId: OrganizationId,
    { prompt, storeName, products }: { readonly prompt: string; readonly storeName: string; readonly products: readonly Product[] },
  ): Promise<GeneratedDraft> {
    const template = await generateDraft(generator, { prompt, storeName, products });
    if (!assistant.costsMoney) return template;
    const { snapshot } = template;
    const { language } = snapshot;
    const productIds = idsOf(products);
    const check = checkEditsOn({ snapshot, language }, productIds, []);
    const proposed = await askAssistant(organizationId, { task: "build", prompt, language, snapshot, products }, check);
    if (!proposed.ok || proposed.data.edits.length === 0) return { snapshot, usedFallback: true };
    const made = applyStoreEdits(snapshot, proposed.data.edits, productIds, language);
    return made.ok ? { snapshot: made.snapshot, usedFallback: false } : { snapshot, usedFallback: true };
  }

  // Refreshes the public page after a change that succeeded, and only when visitors can see the store.
  function announce(store: Pick<OwnedStore, "slug" | "publishedRevId">): void {
    if (store.publishedRevId !== null) onPublicChange(store.slug);
  }

  async function openStore(userId: string, name: string): Promise<Result<{ store: OwnedStore; workspace: Workspace }>> {
    const workspace = workspaceOf(await organizations.openFor(userId, name));
    const store = await workspace.stores.create(name);
    return store.ok ? ok({ store: store.data, workspace }) : store;
  }

  return guarded({
    getSession: () => identity.getSession(),
    signUp: (input) => limited(RATE_LIMITS.signUp, clientAddress, () => identity.signUp(input)),
    signIn: (input) => limited(RATE_LIMITS.signIn, clientAddress, () => identity.signIn(input)),
    signOut: () => identity.signOut(),
    requestPasswordReset: (input) =>
      limited(RATE_LIMITS.passwordReset, clientAddress, () => identity.requestPasswordReset(input)),
    resetPassword: (input) => limited(RATE_LIMITS.newPassword, clientAddress, () => identity.resetPassword(input)),

    startDemo: () =>
      limited(RATE_LIMITS.demo, clientAddress, async () => {
        const demo = await identity.createDemoUser();
        if (!demo.ok) return demo;
        const { session, establish } = demo.data;
        const opened = await openStore(session.userId, "Demo store");
        if (!opened.ok) return opened;
        const { store, workspace } = opened.data;
        const products = await workspace.catalog.importAll(store.id);
        if (!products.ok) return products;
        establish();
        return ok({ session, storeId: store.id });
      }),

    getMyStore: () =>
      asUser(async (userId) => {
        const organizationId = await organizations.findFor(userId);
        return organizationId ? workspaceOf(organizationId).stores.findMine() : ok(null);
      }),
    createStore: (input) =>
      asUser(async (userId) => {
        const parsed = CreateStoreSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        const opened = await openStore(userId, parsed.data.name);
        return opened.ok ? ok(opened.data.store) : opened;
      }),
    updateStoreSettings: (input) =>
      asMember(async ({ stores }) => {
        const updated = await stores.updateSettings(input);
        if (updated.ok) announce(updated.data);
        return updated;
      }),

    generateStore: (input) =>
      asUser(async () => {
        const parsed = GenerateStoreSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        const { storeId, prompt, baseRevId } = parsed.data;
        return withStore(storeId, async (store, { organizationId, catalog, stores }) => {
          // Checked before the prompt is counted, so a stale editor does not use up the limit.
          if (store.draftRevId !== baseRevId) return fail("CONFLICT");
          return limited(RATE_LIMITS.prompt, organizationId, async () => {
            const products = await catalog.list(store.id);
            if (!products.ok) return products;
            // Outside any transaction, because a model can take many seconds. Saving checks the draft again.
            const draft = await buildDraft(organizationId, { prompt, storeName: store.name, products: products.data });
            const message = `Generated: ${prompt}`.slice(0, LIMITS.revisionMessage.max).trim();
            const revision = await stores.saveRevision(
              { storeId, parentRevId: baseRevId, snapshot: draft.snapshot, message },
              "AI",
            );
            return revision.ok ? ok({ revision: revision.data, usedFallback: draft.usedFallback }) : revision;
          });
        });
      }),

    proposeEdits: (input) =>
      asUser(async () => {
        const parsed = ProposeEditsSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        const { storeId, ...request } = parsed.data;
        return withStore(storeId, (store, { organizationId, catalog, photos }) =>
          limited(RATE_LIMITS.prompt, organizationId, async () => {
            const [products, own] = await Promise.all([catalog.list(store.id), photos.list(store.id)]);
            if (!products.ok) return products;
            if (!own.ok) return own;
            const check = checkEditsOn(request, idsOf(products.data), idsOf(own.data));
            return askAssistant(organizationId, { task: "change", ...request, products: products.data }, check);
          }),
        );
      }),

    saveRevision: (input) => asMember(({ stores }) => stores.saveRevision(input)),
    listRevisions: (storeId) => withStore(storeId, (store, { stores }) => stores.listRevisions(store.id)),
    restoreRevision: (input) => asMember(({ stores }) => stores.restoreRevision(input)),
    publishRevision: (input) =>
      asMember(async ({ stores }) => {
        const published = await stores.publishRevision(input);
        if (published.ok) announce(published.data);
        return published;
      }),

    listProducts: (storeId) => withStore(storeId, (store, { catalog }) => catalog.list(store.id)),
    importCatalog: (storeId) =>
      withStore(storeId, async (store, { catalog }) => {
        const imported = await catalog.importAll(store.id);
        if (imported.ok) announce(store);
        return imported;
      }),
    updateProductPrice: (input) =>
      asUser(async () => {
        const parsed = UpdateProductPriceSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        const { storeId, productId, price } = parsed.data;
        return withStore(storeId, async (store, { catalog }) => {
          const updated = await catalog.updatePrice(store.id, productId, price);
          if (updated.ok) announce(store);
          return updated;
        });
      }),

    createProduct: (input) =>
      asUser(async () => {
        const parsed = CreateProductSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        const { storeId, ...product } = parsed.data;
        return withStore(storeId, (store, { organizationId, catalog }) =>
          limited(RATE_LIMITS.product, organizationId, async () => {
            const created = await catalog.create(store.id, product);
            if (created.ok) announce(store);
            return created;
          }),
        );
      }),
    updateProductPhoto: (input) =>
      asUser(async () => {
        const parsed = UpdateProductPhotoSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        const { storeId, productId, assetId } = parsed.data;
        return withStore(storeId, async (store, { catalog }) => {
          const updated = await catalog.updatePhoto(store.id, productId, assetId);
          if (updated.ok) announce(store);
          return updated;
        });
      }),

    uploadPhoto: ({ storeId, image }) =>
      withStore(storeId, (store, { organizationId, photos }) =>
        limited(RATE_LIMITS.photo, organizationId, async () => photos.upload(store.id, new Uint8Array(await image.arrayBuffer()))),
      ),
    listPhotos: (storeId) => withStore(storeId, (store, { photos }) => photos.list(store.id)),

    getPublishedStore: (slug) =>
      atAddress(slug, async ({ storeId, snapshot, ...shop }, { catalog }) =>
        ok({
          store: { slug: shop.slug, name: shop.name, currency: shop.currency, whatsappPhone: shop.whatsappPhone },
          snapshot,
          products: await catalog.listPublic(storeId),
        }),
      ),
    createOrder: (input) =>
      limited(RATE_LIMITS.order, clientAddress, async () => {
        const parsed = CreateOrderInputSchema.safeParse(input);
        if (!parsed.success) return fail("VALIDATION");
        return atAddress(parsed.data.slug, (shop, { orders }) => orders.create(shop, parsed.data));
      }),
    listOrders: (storeId) => withStore(storeId, (store, { orders }) => orders.list(store.id)),
    listCustomers: (storeId) => withStore(storeId, (store, { orders }) => orders.listCustomers(store.id)),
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

function idsOf(items: readonly { readonly id: string }[]): string[] {
  return items.map(({ id }) => id);
}

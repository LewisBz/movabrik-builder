import { unstable_cache } from "next/cache";
import { storeCacheTag, type StorefrontGateway } from "@/contract";
import { getServerGateway, isSimulatedSource } from "@/features/gateway/adapter";
import { verifyPublished, type VerifiedStore } from "./published";

// Safety net for a published page. Publishing invalidates the store tag at once, so this only limits staleness.
export const STORE_REVALIDATE_SECONDS = 300;

export type StoreLookup = { readonly status: "found"; readonly store: VerifiedStore } | { readonly status: "missing" };

// Runs one load and keeps its result under the given store key. A load that throws is not kept.
export type CacheRunner = (slug: string, load: () => Promise<VerifiedStore>) => Promise<VerifiedStore>;

export interface StoreLoadDeps {
  readonly gateway: StorefrontGateway;
  readonly cache: CacheRunner;
}

class MissingStore extends Error {
  constructor() {
    super("store is not published");
  }
}

export const cachedByStore: CacheRunner = (slug, load) =>
  unstable_cache(load, ["published-store", slug], {
    tags: [storeCacheTag(slug)],
    revalidate: STORE_REVALIDATE_SECONDS,
  })();

// Reads a published store. Not found and unusable stores are "missing"; other failures throw.
// Only a found store is cached: a throw or a missing answer leaves the cache empty.
export async function loadPublishedStore(
  slug: string,
  deps: StoreLoadDeps = { gateway: getServerGateway(), cache: cachedByStore },
): Promise<StoreLookup> {
  try {
    const store = await deps.cache(slug, () => fetchVerified(deps.gateway, slug));
    return { status: "found", store };
  } catch (error) {
    if (error instanceof MissingStore) return { status: "missing" };
    throw error;
  }
}

async function fetchVerified(gateway: StorefrontGateway, slug: string): Promise<VerifiedStore> {
  const result = await gateway.getPublishedStore(slug);
  if (!result.ok) {
    if (result.error.code === "NOT_FOUND") throw new MissingStore();
    throw new Error(`published store could not be loaded: ${result.error.code}`);
  }
  const verified = verifyPublished(result.data);
  if (verified === null) throw new MissingStore();
  return verified;
}

// What a missing store answers. The browser may hold a store the server does not know (simulated source),
// so the page then answers 200 with a shell that the browser checks. A real source answers a real 404.
export function missingStorePolicy(): "shell" | "not-found" {
  return isSimulatedSource() ? "shell" : "not-found";
}

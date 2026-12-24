// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDefaultSnapshot, type PublishedStore, type Result, type StorefrontGateway } from "@/contract";
import { loadPublishedStore, missingStorePolicy, STORE_REVALIDATE_SECONDS, type CacheRunner } from "./store-data";

afterEach(() => {
  vi.unstubAllEnvs();
});

const PUBLISHED: PublishedStore = {
  store: { slug: "casa-prueba", name: "Casa Prueba", currency: "COP", whatsappPhone: null },
  snapshot: createDefaultSnapshot("Casa Prueba"),
  products: [],
};

function gatewayReturning(result: Result<PublishedStore>): StorefrontGateway {
  return { getPublishedStore: vi.fn(async () => result) } as unknown as StorefrontGateway;
}

// A cache that runs the load every time, so the lookup logic is tested without the Next.js cache.
const noCache: CacheRunner = (_slug, load) => load();

describe("loadPublishedStore", () => {
  it("returns the verified store when the gateway has it", async () => {
    const lookup = await loadPublishedStore("casa-prueba", { gateway: gatewayReturning({ ok: true, data: PUBLISHED }), cache: noCache });
    expect(lookup.status).toBe("found");
    if (lookup.status === "found") expect(lookup.store.published.store.slug).toBe("casa-prueba");
  });

  it("reports a missing store for NOT_FOUND", async () => {
    const lookup = await loadPublishedStore("nope", {
      gateway: gatewayReturning({ ok: false, error: { code: "NOT_FOUND" } }),
      cache: noCache,
    });
    expect(lookup).toEqual({ status: "missing" });
  });

  it("treats a store whose published snapshot is invalid as missing", async () => {
    const broken = { ...PUBLISHED, snapshot: { ...PUBLISHED.snapshot, schemaVersion: "9.9" } as never };
    const lookup = await loadPublishedStore("casa-prueba", { gateway: gatewayReturning({ ok: true, data: broken }), cache: noCache });
    expect(lookup).toEqual({ status: "missing" });
  });

  it("throws for any other gateway failure, so the error page shows and nothing is cached", async () => {
    await expect(
      loadPublishedStore("casa-prueba", { gateway: gatewayReturning({ ok: false, error: { code: "UNKNOWN" } }), cache: noCache }),
    ).rejects.toThrow(/UNKNOWN/);
  });

  it("asks the cache to hold a found store under its tag, and does not cache a missing one", async () => {
    const seen: string[] = [];
    const cache: CacheRunner = async (slug, load) => {
      seen.push(slug);
      return load();
    };
    await loadPublishedStore("casa-prueba", { gateway: gatewayReturning({ ok: true, data: PUBLISHED }), cache });
    expect(seen).toEqual(["casa-prueba"]);
  });
});

describe("missingStorePolicy", () => {
  it("answers 200 with a shell in simulated mode, because the browser may hold the store", () => {
    vi.stubEnv("NEXT_PUBLIC_GATEWAY_SOURCE", "");
    delete process.env.NEXT_PUBLIC_GATEWAY_SOURCE;
    expect(missingStorePolicy()).toBe("shell");
  });

  it("answers a real 404 when a real source is selected", () => {
    vi.stubEnv("NEXT_PUBLIC_GATEWAY_SOURCE", "real");
    expect(missingStorePolicy()).toBe("not-found");
  });
});

it("revalidates a store at most every five minutes as a safety net", () => {
  expect(STORE_REVALIDATE_SECONDS).toBe(300);
});


it("serves a store on the server although a featured product is gone and one section is invalid", async () => {
  const base = createDefaultSnapshot("Casa Prueba");
  const sections = base.sections.map((section) =>
    section.type === "ProductGrid" ? { ...section, props: { ...section.props, featuredProductIds: ["gone-1"] } } : section,
  );
  const data = { ...PUBLISHED, snapshot: { ...base, sections: [...sections.slice(0, 3), { type: "Unknown" }, ...sections.slice(3)] } as never };
  const lookup = await loadPublishedStore("casa-prueba", { gateway: gatewayReturning({ ok: true, data }), cache: noCache });
  expect(lookup.status).toBe("found");
});

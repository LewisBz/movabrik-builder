// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { createBrowserGateway, getServerGateway, isSimulatedSource, selectedSource } from "./adapter";
import { createMemoryStorage } from "@/mocks/gateway-mock";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("source selection", () => {
  it("uses the simulated source when nothing is configured", () => {
    vi.stubEnv("NEXT_PUBLIC_GATEWAY_SOURCE", "");
    delete process.env.NEXT_PUBLIC_GATEWAY_SOURCE;
    expect(selectedSource()).toBe("simulated");
    expect(isSimulatedSource()).toBe(true);
  });

  it("refuses to build a gateway for a source that has no adapter", () => {
    vi.stubEnv("NEXT_PUBLIC_GATEWAY_SOURCE", "real");
    expect(isSimulatedSource()).toBe(false);
    expect(() => getServerGateway()).toThrow(/No storefront gateway adapter/);
    expect(() => createBrowserGateway({ storage: createMemoryStorage(), latencyMs: 0 })).toThrow(/real/);
  });
});

describe("getServerGateway", () => {
  it("returns one shared simulated gateway that serves a fixture store", async () => {
    const gateway = getServerGateway();
    expect(getServerGateway()).toBe(gateway);
    const result = await gateway.getPublishedStore("casa-esencia");
    expect(result.ok).toBe(true);
  });

  it("answers NOT_FOUND for a store that was never published", async () => {
    const result = await getServerGateway().getPublishedStore("nido-hogar");
    expect(result).toEqual({ ok: false, error: { code: "NOT_FOUND" } });
  });
});

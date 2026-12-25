import { describe, expect, it, vi } from "vitest";
import type { StorefrontGateway } from "@/contract";
import { createMockGateway } from "@/mocks/gateway-mock";
import { createHttpGateway } from "@/features/gateway/http-gateway";
import { describeGateway } from "@/mocks/gateway-contract";
import { handleGatewayRequest, handlePhotoUpload } from "./http";

const ORIGIN = "http://localhost:3000";

function post(body: string, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}/api/gateway/x`, { method: "POST", body, headers: { "content-type": "application/json", ...headers } });
}

function send(gateway: StorefrontGateway, operation: string, request: Request): Promise<Response> {
  return handleGatewayRequest(request, operation, async () => gateway);
}

// The browser adapter and the endpoint together: nothing of the contract is lost on the way through HTTP.
describeGateway("http gateway", () => {
  const behind = createMockGateway();
  return createHttpGateway((url, init) => {
    const request = new Request(`${ORIGIN}${url}`, init);
    if (url.startsWith("/api/photos")) return handlePhotoUpload(request, async () => behind);
    return send(behind, url.slice("/api/gateway/".length), request);
  });
});

describe("gateway endpoint", () => {
  it("answers 404 for a name that is not an operation, inherited ones included", async () => {
    for (const name of ["dropTables", "constructor", "__proto__"]) {
      expect((await send(createMockGateway(), name, post("{}"))).status).toBe(404);
    }
  });

  it("refuses a request sent by another site without creating a gateway", async () => {
    const create = vi.fn<() => Promise<StorefrontGateway>>();
    const response = await handleGatewayRequest(post("{}", { "sec-fetch-site": "cross-site" }), "signOut", create);
    expect(response.status).toBe(401);
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses a body that is not a small JSON object", async () => {
    const gateway = createMockGateway();
    const bodies = [post("not json"), post("null"), post("{}", { "content-type": "text/plain" }), post(JSON.stringify({ input: "a".repeat(200_000) }))];
    for (const request of bodies) expect((await send(gateway, "getSession", request)).status).toBe(400);
  });

  it("sends the wait time of a limit as a header and forbids caching", async () => {
    const gateway = createMockGateway({ failures: { startDemo: { code: "RATE_LIMITED", retryAfter: 42 } } });
    const response = await send(gateway, "startDemo", post("{}"));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("42");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});

describe("photo endpoint", () => {
  const upload = (headers: Record<string, string>) =>
    new Request(`${ORIGIN}/api/photos?store=s1`, { method: "POST", body: "x", headers: { "content-type": "image/webp", ...headers } });

  it("refuses another site, a body that is not a picture and one that is too large, without creating a gateway", async () => {
    const create = vi.fn<() => Promise<StorefrontGateway>>();
    const status = async (headers: Record<string, string>) => (await handlePhotoUpload(upload(headers), create)).status;
    expect(await status({ "sec-fetch-site": "cross-site" })).toBe(401);
    expect(await status({ "content-type": "text/plain" })).toBe(400);
    expect(await status({ "content-length": "5000000" })).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it("is the only way to upload", async () => {
    expect((await send(createMockGateway(), "uploadPhoto", post("{}"))).status).toBe(404);
  });
});

describe("http gateway", () => {
  it("reports NETWORK when the request does not arrive", async () => {
    const gateway = createHttpGateway(() => Promise.reject(new TypeError("Failed to fetch")));
    expect(await gateway.getSession()).toEqual({ ok: false, error: { code: "NETWORK" } });
  });

  it("reports UNKNOWN when the answer is not a result", async () => {
    const gateway = createHttpGateway(async () => new Response("<html>502</html>", { status: 502 }));
    expect(await gateway.getSession()).toEqual({ ok: false, error: { code: "UNKNOWN" } });
  });
});

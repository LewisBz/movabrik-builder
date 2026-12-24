import { describe, expect, it, vi } from "vitest";
import type { StorefrontGateway } from "@/contract";
import { createMockGateway } from "@/mocks/gateway-mock";
import { createHttpGateway } from "@/features/gateway/http-gateway";
import { describeGateway } from "@/mocks/gateway-contract";
import { handleGatewayRequest } from "./http";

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
  return createHttpGateway((url, init) => send(behind, url.slice("/api/gateway/".length), new Request(`${ORIGIN}${url}`, init)));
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

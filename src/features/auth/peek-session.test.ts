import { afterEach, describe, expect, it } from "vitest";
import { createMockGateway } from "@/mocks/gateway-mock";
import { MOCK_STORAGE_KEY } from "@/mocks/storage-key";
import { peekSession } from "./peek-session";

// The peek reads what the simulated gateway writes. This holds them together.
describe("peekSession", () => {
  afterEach(() => window.localStorage.clear());

  it("agrees with the gateway before and after a session opens and closes", async () => {
    const gateway = createMockGateway({ storage: window.localStorage, latencyMs: 0 });
    expect(await peekSession()).toBe(false);

    await gateway.startDemo();
    expect(await peekSession()).toBe(true);

    await gateway.signOut();
    expect(await peekSession()).toBe(false);
  });

  it("cannot tell from a damaged state", async () => {
    window.localStorage.setItem(MOCK_STORAGE_KEY, "{not json");
    expect(await peekSession()).toBeNull();
  });
});

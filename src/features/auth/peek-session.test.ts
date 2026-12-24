import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockGateway } from "@/mocks/gateway-mock";
import { MOCK_STORAGE_KEY } from "@/mocks/storage-key";
import { peekSession } from "./peek-session";

const source = vi.hoisted(() => ({ amplify: false }));
vi.mock("@/features/gateway/source", () => ({ isAmplifySource: () => source.amplify, isSimulatedSource: () => !source.amplify }));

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

describe("peekSession on the real source", () => {
  afterEach(() => {
    source.amplify = false;
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("asks the server once for all the buttons of a page, and again after a while", async () => {
    source.amplify = true;
    vi.useFakeTimers({ toFake: ["Date"] });
    const send = vi.fn(async () => Response.json({ ok: true, data: { userId: "u1", email: null, isDemo: true } }));
    vi.stubGlobal("fetch", send);

    expect(await Promise.all([peekSession(), peekSession(), peekSession()])).toEqual([true, true, true]);
    expect(send).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(10_001);
    await peekSession();
    expect(send).toHaveBeenCalledTimes(2);
  });
});

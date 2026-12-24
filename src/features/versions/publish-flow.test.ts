import { describe, expect, it } from "vitest";
import type { Result, Store, StorefrontGateway } from "@/contract";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { publishStore, changeFor } from "./publish-flow";

async function demo() {
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  await gateway.startDemo();
  const mine = await gateway.getMyStore();
  const store: Store | null = mine.ok ? mine.data : null;
  if (store === null) throw new Error("no store");
  return { gateway, store };
}

describe("publishStore", () => {
  it("publishes the given revision", async () => {
    const { gateway, store } = await demo();
    const change = changeFor(gateway);
    const outcome = await publishStore(change, { storeId: store.id, revisionId: store.draftRevId });
    expect(outcome).toMatchObject({ kind: "published" });
    const mine = await gateway.getMyStore();
    expect(mine.ok && mine.data?.publishedRevId).toBe(store.draftRevId);
  });

  it("saves the WhatsApp number first and publishes once it is saved", async () => {
    const { gateway, store } = await demo();
    const outcome = await publishStore(changeFor(gateway), { storeId: store.id, revisionId: store.draftRevId, whatsappPhone: "573001234567" });
    expect(outcome).toMatchObject({ kind: "published" });
    const mine = await gateway.getMyStore();
    expect(mine.ok && mine.data?.whatsappPhone).toBe("573001234567");
  });

  it("does not publish when the number cannot be saved, and says so", async () => {
    const { gateway, store } = await demo();
    const failing = failingOn(gateway, "updateStoreSettings", { code: "NETWORK" });
    const outcome = await publishStore(changeFor(failing), { storeId: store.id, revisionId: store.draftRevId, whatsappPhone: "573001234567" });
    expect(outcome).toEqual({ kind: "number-not-saved", error: { code: "NETWORK" } });
    const mine = await gateway.getMyStore();
    expect(mine.ok && mine.data?.publishedRevId).toBeNull();
  });

  it("reports that the number was saved when the publish then fails", async () => {
    const { gateway, store } = await demo();
    const failing = failingOn(gateway, "publishRevision", { code: "CONFLICT" });
    const outcome = await publishStore(changeFor(failing), { storeId: store.id, revisionId: store.draftRevId, whatsappPhone: "573001234567" });
    expect(outcome).toEqual({ kind: "publish-failed", error: { code: "CONFLICT" }, numberSaved: true });
    const mine = await gateway.getMyStore();
    expect(mine.ok && mine.data?.whatsappPhone).toBe("573001234567");
    expect(mine.ok && mine.data?.publishedRevId).toBeNull();
  });

  it("reports a publish failure without a number as not saved, and never throws", async () => {
    const { gateway, store } = await demo();
    const failing = failingOn(gateway, "publishRevision", { code: "UNAUTHENTICATED" });
    const outcome = await publishStore(changeFor(failing), { storeId: store.id, revisionId: store.draftRevId });
    expect(outcome).toEqual({ kind: "publish-failed", error: { code: "UNAUTHENTICATED" }, numberSaved: false });
  });

  it("reports an unknown failure when the gateway throws", async () => {
    const { gateway, store } = await demo();
    const throwing: StorefrontGateway = { ...gateway, publishRevision: () => Promise.reject(new Error("boom")) };
    const outcome = await publishStore(changeFor(throwing), { storeId: store.id, revisionId: store.draftRevId });
    expect(outcome).toEqual({ kind: "publish-failed", error: { code: "UNKNOWN" }, numberSaved: false });
  });
});

function failingOn(gateway: StorefrontGateway, operation: "updateStoreSettings" | "publishRevision", error: { code: "NETWORK" | "CONFLICT" | "UNAUTHENTICATED" }): StorefrontGateway {
  const fail = async (): Promise<Result<never>> => ({ ok: false, error });
  return operation === "updateStoreSettings"
    ? { ...gateway, updateStoreSettings: fail as StorefrontGateway["updateStoreSettings"] }
    : { ...gateway, publishRevision: fail as StorefrontGateway["publishRevision"] };
}

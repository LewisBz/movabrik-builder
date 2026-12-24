import { vi } from "vitest";
import type { GatewayError, Product, Result, Store, StorefrontGateway } from "@/contract";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";

// Test support: a demo store over the mock gateway whose price writes wait until the test answers them.

export interface HeldWrite {
  readonly price: number;
  readonly productId: string;
  readonly accept: () => Promise<void>;
  readonly fail: (error?: GatewayError) => Promise<void>;
}

export async function gatedDemo(edit: (products: Product[]) => Product[] = (products) => products) {
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  await gateway.startDemo();
  const mine = await gateway.getMyStore();
  if (!mine.ok || mine.data === null) throw new Error("store missing");
  const store: Store = mine.data;
  const listed = await gateway.listProducts(store.id);
  if (!listed.ok) throw new Error("products missing");

  const list = gateway.listProducts.bind(gateway);
  vi.spyOn(gateway, "listProducts").mockImplementation(async (storeId) => {
    const result = await list(storeId);
    return result.ok ? { ok: true, data: edit(result.data) } : result;
  });

  const writes: HeldWrite[] = [];
  const update: StorefrontGateway["updateProductPrice"] = gateway.updateProductPrice.bind(gateway);
  vi.spyOn(gateway, "updateProductPrice").mockImplementation(
    (input) =>
      new Promise<Result<Product>>((resolve) => {
        writes.push({
          price: input.price,
          productId: input.productId,
          accept: async () => resolve(await update(input)),
          fail: async (error = { code: "NETWORK" }) => resolve({ ok: false, error }),
        });
      }),
  );
  return { gateway, store, products: edit(listed.data), writes };
}

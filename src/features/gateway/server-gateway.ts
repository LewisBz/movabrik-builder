import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import type { StorefrontGateway } from "@/contract";
import { isAmplifySource, isSimulatedSource, unavailableSource } from "./source";

let simulated: StorefrontGateway | undefined;

// Server code: what the public store pages read from. Kept apart from adapter.ts, which browsers load.
export async function getServerGateway(): Promise<StorefrontGateway> {
  if (isAmplifySource()) {
    const { createPublicGateway } = await import("@/server");
    return createPublicGateway();
  }
  if (!isSimulatedSource()) unavailableSource();
  simulated ??= createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  return simulated;
}

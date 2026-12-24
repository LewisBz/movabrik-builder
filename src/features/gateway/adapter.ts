import { createMockGateway, type MockStorage } from "@/mocks/gateway-mock";
import type { StorefrontGateway } from "@/contract";
import { createHttpGateway } from "./http-gateway";
import { isAmplifySource, isSimulatedSource, unavailableSource } from "./source";

// The one place that decides where the browser's data comes from. Screens only ever receive a StorefrontGateway.
export { SIMULATED_SOURCE, isSimulatedSource, selectedSource } from "./source";

// Simulated latency of every browser call. Tests pass 0 through the latencyMs option.
export const DEFAULT_LATENCY_MS = 400;

export interface BrowserGatewayOptions {
  readonly storage: MockStorage;
  readonly latencyMs: number;
}

// Browser code: the real source, or the simulated adapter over the given storage with simulated latency.
export function createBrowserGateway(options: BrowserGatewayOptions): StorefrontGateway {
  if (isAmplifySource()) return createHttpGateway();
  if (!isSimulatedSource()) unavailableSource();
  return createMockGateway({ storage: options.storage, latencyMs: options.latencyMs });
}

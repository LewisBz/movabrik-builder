import { createMockGateway, createMemoryStorage, type MockStorage } from "@/mocks/gateway-mock";
import type { StorefrontGateway } from "@/contract";

// The one place that decides where data comes from. Screens only ever receive a StorefrontGateway.
// Only the simulated source exists today. A real adapter is added here, behind its own source name.
export const SIMULATED_SOURCE = "simulated";

export function selectedSource(): string {
  return process.env.NEXT_PUBLIC_GATEWAY_SOURCE ?? SIMULATED_SOURCE;
}

export function isSimulatedSource(): boolean {
  return selectedSource() === SIMULATED_SOURCE;
}

function unavailableSource(): never {
  throw new Error(`No storefront gateway adapter exists for source "${selectedSource()}"`);
}

let serverInstance: StorefrontGateway | undefined;

// Server code: the simulated adapter over fixtures held in memory of this process.
export function getServerGateway(): StorefrontGateway {
  if (!isSimulatedSource()) unavailableSource();
  serverInstance ??= createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  return serverInstance;
}

// Simulated latency of every browser call. Tests pass 0 through the latencyMs option.
export const DEFAULT_LATENCY_MS = 400;

export interface BrowserGatewayOptions {
  readonly storage: MockStorage;
  readonly latencyMs: number;
}

// Browser code: the simulated adapter over the given storage, with simulated latency.
export function createBrowserGateway(options: BrowserGatewayOptions): StorefrontGateway {
  if (!isSimulatedSource()) unavailableSource();
  return createMockGateway({ storage: options.storage, latencyMs: options.latencyMs });
}

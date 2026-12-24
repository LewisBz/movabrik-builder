import type { StorefrontGateway } from "@/contract";
import type { MockGatewayOptions, MockStorage } from "@/mocks/gateway-mock";

// Takes the place of "@/mocks/gateway-mock" in builds that use the server (see next.config.ts), so visitors do not
// download the simulated data. The types keep it in step with the module it replaces.
export function createMemoryStorage(): MockStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
  };
}

export const createMockGateway: (options?: MockGatewayOptions) => StorefrontGateway = () => {
  throw new Error("This build uses the server. The simulated data is not part of it.");
};

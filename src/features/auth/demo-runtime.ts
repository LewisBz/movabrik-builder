import type { DemoStart, Result, StorefrontGateway } from "@/contract";
import { createBrowserGateway, DEFAULT_LATENCY_MS } from "@/features/gateway/adapter";
import { settle } from "@/features/gateway/hooks";
import { sharedBrowserStorage } from "@/features/gateway/storage";
import { startDemoOnce } from "./start-demo";

// What the public pages need from the gateway. This module and everything behind it is loaded on demand,
// so reading the landing does not download the gateway.
export interface DemoRuntime {
  readonly signedIn: () => Promise<boolean>;
  readonly start: () => Promise<Result<DemoStart>>;
}

export function createDemoRuntime(gateway: StorefrontGateway): DemoRuntime {
  return {
    async signedIn() {
      const session = await settle(() => gateway.getSession());
      return session.ok && session.data !== null;
    },
    start: () => startDemoOnce(gateway),
  };
}

let instance: DemoRuntime | undefined;

export function browserDemoRuntime(): DemoRuntime {
  instance ??= createDemoRuntime(createBrowserGateway({ storage: sharedBrowserStorage(), latencyMs: DEFAULT_LATENCY_MS }));
  return instance;
}

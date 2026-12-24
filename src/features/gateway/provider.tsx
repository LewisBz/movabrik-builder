"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { StorefrontGateway } from "@/contract";
import type { MockStorage } from "@/mocks/gateway-mock";
import { createBrowserGateway } from "./adapter";
import { browserLocalStorage, createBrowserStorage } from "./storage";

// Simulated latency of every browser call. Tests pass 0 through the latencyMs option.
export const DEFAULT_LATENCY_MS = 400;

const GatewayContext = createContext<StorefrontGateway | null>(null);

export interface GatewayProviderProps {
  readonly children: ReactNode;
  readonly latencyMs?: number;
  // Replaces the browser storage, so a test can share or inspect it.
  readonly storage?: MockStorage;
  // Replaces the whole gateway, for tests of components that call it.
  readonly gateway?: StorefrontGateway;
}

export function GatewayProvider({ children, latencyMs = DEFAULT_LATENCY_MS, storage, gateway }: GatewayProviderProps) {
  const [created] = useState(() =>
    gateway ?? createBrowserGateway({ storage: storage ?? createBrowserStorage(browserLocalStorage()), latencyMs }),
  );
  return <GatewayContext value={created}>{children}</GatewayContext>;
}

export function useGateway(): StorefrontGateway {
  const gateway = useContext(GatewayContext);
  if (gateway === null) throw new Error("useGateway must be used inside GatewayProvider");
  return gateway;
}

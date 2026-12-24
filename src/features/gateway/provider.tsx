"use client";

import { useState, type ReactNode } from "react";
import type { StorefrontGateway } from "@/contract";
import type { MockStorage } from "@/mocks/gateway-mock";
import { createBrowserGateway, DEFAULT_LATENCY_MS } from "./adapter";
import { GatewayContext, useGateway } from "./gateway-context";
import { sharedBrowserStorage } from "./storage";

export { DEFAULT_LATENCY_MS, useGateway };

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
    gateway ?? createBrowserGateway({ storage: storage ?? sharedBrowserStorage(), latencyMs }),
  );
  return <GatewayContext value={created}>{children}</GatewayContext>;
}

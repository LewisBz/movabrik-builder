"use client";

import { useState, type ReactNode } from "react";
import { GatewayContext } from "./gateway-context";
import { createHttpGateway } from "./http-gateway";

// Public store pages with the real source: the same gateway, without the code of the simulated one.
export function HttpGatewayProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [gateway] = useState(() => createHttpGateway());
  return <GatewayContext value={gateway}>{children}</GatewayContext>;
}

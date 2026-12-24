"use client";

import type { ReactNode } from "react";
import { GatewayProvider } from "@/features/gateway/provider";
import { SessionProvider } from "./session-provider";

// The gateway and the session for one route group. Only screens under it load this code.
export function SessionBoundary({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <GatewayProvider>
      <SessionProvider>{children}</SessionProvider>
    </GatewayProvider>
  );
}

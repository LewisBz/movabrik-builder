"use client";

import { useEffect, type ReactNode } from "react";
import { askForStoreEarly } from "@/features/gateway/early-store";
import { GatewayProvider, useGateway } from "@/features/gateway/provider";
import { SessionProvider } from "./session-provider";

// The gateway and the session for one route group. Only screens under it load this code. `withStore` is for the
// screens that show the store as soon as the session is known.
export function SessionBoundary({ children, withStore = false }: Readonly<{ children: ReactNode; withStore?: boolean }>) {
  return (
    <GatewayProvider>
      {withStore ? <AskForStore /> : null}
      <SessionProvider>{children}</SessionProvider>
    </GatewayProvider>
  );
}

function AskForStore() {
  const gateway = useGateway();
  useEffect(() => askForStoreEarly(gateway), [gateway]);
  return null;
}

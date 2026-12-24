"use client";

import { useState } from "react";
import { GatewayProvider } from "@/features/gateway/provider";
import { StoreBridge } from "../../s/[slug]/store-bridge";
import { brokenStoreGateway, SAMPLE_SLUG, type BrokenCase } from "./sample";

// The browser path alone: the server rendered nothing, so the bridge reads and checks the store itself.
export function BrowserStore({ broken }: { readonly broken: BrokenCase }) {
  const [gateway] = useState(() => brokenStoreGateway(broken));
  return (
    <GatewayProvider gateway={gateway}>
      <StoreBridge slug={SAMPLE_SLUG} fingerprint={null} serverView={null} />
    </GatewayProvider>
  );
}

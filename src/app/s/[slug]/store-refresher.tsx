"use client";

import { useRouter } from "next/navigation";
import { useRefreshOnReturn } from "./use-refresh-on-return";

// Asks the server for the store again when the visitor returns to the tab. router.refresh keeps the client state:
// the cart, the scroll position and any open form stay as they are, and the new markup replaces the old without a flash.
export function StoreRefresher() {
  const router = useRouter();
  useRefreshOnReturn(() => router.refresh());
  return null;
}

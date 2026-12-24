"use client";

import type { ReactNode } from "react";
import { useSession } from "@/features/auth/session-provider";
import { isSignedIn } from "@/features/auth/session-state";
import { CurrentStoreProvider } from "./current-store";

// Starts over for every account, so nothing loaded for one is ever shown to another, also when the
// account changes in a different tab.
export function AccountStore({ children }: Readonly<{ children: ReactNode }>) {
  const { state } = useSession();
  const account = isSignedIn(state) ? state.session.userId : "";
  return <CurrentStoreProvider key={account}>{children}</CurrentStoreProvider>;
}

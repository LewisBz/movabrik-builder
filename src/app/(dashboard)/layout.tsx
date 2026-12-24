import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RequireSession } from "@/features/auth/require-session";
import { SessionBoundary } from "@/features/auth/session-boundary";
import { AppShell } from "@/features/shell/app-shell";
import { CurrentStoreProvider } from "@/features/shell/current-store";

// Private screens: never indexed, and every one of them waits for a confirmed session and store.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <SessionBoundary>
      <RequireSession>
        <CurrentStoreProvider>
          <AppShell>{children}</AppShell>
        </CurrentStoreProvider>
      </RequireSession>
    </SessionBoundary>
  );
}

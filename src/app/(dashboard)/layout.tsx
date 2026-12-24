import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RequireSession } from "@/features/auth/require-session";
import { SessionBoundary } from "@/features/auth/session-boundary";
import { AppShell } from "@/features/shell/app-shell";
import { AccountStore } from "@/features/shell/account-store";
import { FrameSkeleton } from "@/features/shell/frame-skeleton";
import { PreferredLanguage } from "@/i18n/language-context";
import { ToastProvider } from "@/components/ui";
import { AppFonts } from "../app-fonts";

// One day. Without a time, Amplify Hosting answers a link with the whole HTML page (see navigation-data.test.ts).
export const revalidate = 86400;

// Private screens: never indexed, and every one of them waits for a confirmed session and store.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AppFonts>
      <PreferredLanguage>
        <ToastProvider>
          <SessionBoundary withStore>
            <RequireSession fallback={<FrameSkeleton />}>
              <AccountStore>
                <AppShell>{children}</AppShell>
              </AccountStore>
            </RequireSession>
          </SessionBoundary>
        </ToastProvider>
      </PreferredLanguage>
    </AppFonts>
  );
}

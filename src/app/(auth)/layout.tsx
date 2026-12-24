import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { SessionBoundary } from "@/features/auth/session-boundary";
import { EXAMPLE_STORES } from "@/features/marketing/examples";
import { BrowserBar, FramedStore } from "@/features/marketing/framed-store";
import { AppFonts } from "../app-fonts";

// One day. Without a time, Amplify Hosting answers a link with the whole HTML page (see navigation-data.test.ts).
export const revalidate = 86400;

// The form on one side and, on wide screens, an example of what the account is for on the other.
export default function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  const example = EXAMPLE_STORES[0];
  return (
    <AppFonts>
      <SessionBoundary>
        <div className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="flex min-w-0 flex-col">
            <header className="px-6 py-3">
              <Link href={ROUTES.home} aria-label="Movabrik Builder, back to the start page" className="inline-flex min-h-11 items-center">
                <Logo />
              </Link>
            </header>
            <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 pt-4 pb-12 lg:justify-center">
              {children}
            </main>
          </div>
          {example ? (
            <aside aria-label="Example store" className="hidden min-w-0 flex-col gap-4 border-l border-border bg-surface-sunken pt-12 pl-12 lg:flex">
              <p className="pr-12 font-display text-2xl font-semibold text-balance text-fg">
                Describe what you sell. Get a store like this one.
              </p>
              <p className="text-sm text-fg-muted">An example store, shown as a preview.</p>
              <figure
                aria-label={`Preview of ${example.store.name}, an example store`}
                className="flex flex-1 flex-col overflow-hidden rounded-tl-card border-t border-l border-border-strong bg-surface"
              >
                <BrowserBar />
                <FramedStore example={example} className="min-h-96 flex-1" />
              </figure>
            </aside>
          ) : null}
        </div>
      </SessionBoundary>
    </AppFonts>
  );
}

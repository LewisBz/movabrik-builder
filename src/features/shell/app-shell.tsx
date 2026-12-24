"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ErrorState, Logo, Skeleton } from "@/components/ui";
import { ExternalLinkIcon } from "@/components/ui/icons";
import { ROUTES } from "@/config/routes";
import { isSignedIn } from "@/features/auth/session-state";
import { useSession } from "@/features/auth/session-provider";
import { useCurrentStore } from "./current-store";
import { AccountMenu } from "./account-menu";
import { DemoNotice } from "./demo-notice";
import { NAV_ITEMS, isCurrentPath } from "./nav-items";

// The signed-in frame. It renders its children only once the store is known, so no private content shows before that.
export function AppShell({ children }: Readonly<{ children: ReactNode }>) {
  const { state } = useSession();
  const current = useCurrentStore();
  const router = useRouter();
  const pathname = usePathname();

  const hasNoStore = current.status === "none";
  useEffect(() => {
    if (hasNoStore) router.replace(ROUTES.createStore);
  }, [hasNoStore, router]);

  if (hasNoStore) return <ShellSkeleton />;
  if (current.status === "loading") return <ShellSkeleton />;
  if (current.status === "error" || current.store === null) {
    return (
      <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-6 py-16">
        <ErrorState
          headingLevel={1}
          title="We could not load your store"
          text="Check your connection, then try again."
          onRetry={current.refresh}
        />
      </main>
    );
  }

  const store = current.store;
  const isDemo = isSignedIn(state) && state.status === "demo";

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 px-4 pt-2 sm:px-6 sm:pb-2 lg:gap-x-6">
          <Link href={ROUTES.builder} className="shrink-0" aria-label="Movabrik Builder, go to the builder">
            <Logo className="text-base max-sm:[&>span]:hidden" />
          </Link>
          <p className="hidden max-w-48 min-w-0 truncate text-sm font-medium text-fg-muted md:block" title={store.name}>
            {store.name}
          </p>
          <nav aria-label="Main" className="order-last -mx-4 mt-2 w-[calc(100%+2rem)] border-t border-border sm:order-none sm:mx-0 sm:mt-0 sm:w-auto sm:border-0">
            <ul className="flex gap-1 overflow-x-auto px-4 sm:px-0">
              {NAV_ITEMS.map((item) => {
                const active = isCurrentPath(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium whitespace-nowrap sm:min-h-10 ${
                        active ? "border-accent text-fg" : "border-transparent text-fg-muted hover:text-fg"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="ml-auto flex items-center gap-4">
            {store.publishedRevId !== null ? (
              <Link href={`/s/${store.slug}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-fg underline underline-offset-4">
                View public store
                <ExternalLinkIcon className="size-4" />
              </Link>
            ) : null}
            <AccountMenu storeName={store.name} />
          </div>
        </div>
      </header>
      {isDemo ? <DemoNotice /> : null}
      <main id="main" className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div role="status" aria-label="Loading your store" className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-10 sm:px-6">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-72 w-full" />
    </div>
  );
}


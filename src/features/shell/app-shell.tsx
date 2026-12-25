"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ErrorState, Logo } from "@/components/ui";
import { ExternalLinkIcon } from "@/components/ui/icons";
import { ROUTES } from "@/config/routes";
import { isSignedIn } from "@/features/auth/session-state";
import { useSession } from "@/features/auth/session-provider";
import { useLanguage } from "@/i18n/language-context";
import { localPath } from "@/i18n/paths";
import { SHELL_COPY } from "./copy";
import { useCurrentStore } from "./current-store";
import { AccountMenu } from "./account-menu";
import { DemoNotice, dismissDemoNotice, isDemoNoticeDismissed } from "./demo-notice";
import { FrameSkeleton } from "./frame-skeleton";
import { NAV_ITEMS, isCurrentPath } from "./nav-items";

// The signed-in frame. It renders its children only once the store is known, so no private content shows before that.
export function AppShell({ children }: Readonly<{ children: ReactNode }>) {
  const { state } = useSession();
  const current = useCurrentStore();
  const router = useRouter();
  const pathname = usePathname();
  const language = useLanguage();
  const copy = SHELL_COPY[language];
  const [noticeDismissed, setNoticeDismissed] = useState(isDemoNoticeDismissed);

  const hasNoStore = current.status === "none";
  useEffect(() => {
    if (hasNoStore) router.replace(localPath(ROUTES.createStore, language));
  }, [hasNoStore, router, language]);

  // The page names itself in English, because it is made before the language of the merchant is known.
  const screen = NAV_ITEMS.find((item) => isCurrentPath(pathname, item.href))?.name;
  useEffect(() => {
    if (screen !== undefined) document.title = copy.nav[screen];
  }, [screen, copy]);

  if (hasNoStore) return <FrameSkeleton />;
  if (current.status === "loading") return <FrameSkeleton />;
  if (current.status === "error" || current.store === null) {
    return (
      <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-6 py-16">
        <ErrorState
          headingLevel={1}
          title={copy.loadFailed.title}
          text={copy.loadFailed.text}
          onRetry={() => void current.refresh()}
        />
      </main>
    );
  }

  const store = current.store;
  const isDemo = isSignedIn(state) && state.status === "demo";
  // The editor fills the window below the header and scrolls inside its own panes, so the page itself never scrolls.
  const fullBleed = pathname === ROUTES.builder;

  return (
    <div className={fullBleed ? "flex h-dvh flex-col" : "flex min-h-full flex-1 flex-col"}>
      <header className="shrink-0 border-b border-border bg-surface">
        <div className={`flex items-center gap-x-2 px-4 max-[359px]:gap-x-1 max-[359px]:px-3 sm:gap-x-4 sm:px-6 sm:py-1 lg:gap-x-6 ${fullBleed ? "w-full" : "mx-auto max-w-6xl"}`}>
          <Link href={ROUTES.builder} className="inline-flex min-h-11 shrink-0 items-center max-sm:min-w-9" aria-label={copy.logo}>
            <Logo className="text-base max-sm:[&>span]:hidden" />
          </Link>
          <nav aria-label={copy.nav.label} className="min-w-0">
            <ul className="flex overflow-x-auto sm:gap-1">
              {NAV_ITEMS.map((item) => {
                const active = isCurrentPath(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`inline-flex min-h-11 items-center border-b-2 px-2 max-[359px]:px-1.5 text-sm font-medium whitespace-nowrap transition-colors duration-fast ease-out sm:min-h-10 sm:px-3 pointer-coarse:min-h-11 ${
                        active ? "border-accent text-fg forced-colors:border-[Highlight]" : "border-transparent text-fg-muted hover:text-fg forced-colors:border-[Canvas]"
                      }`}
                    >
                      {copy.nav[item.name]}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-4">
            <p className="hidden max-w-48 min-w-0 truncate text-sm text-fg-muted lg:block" title={store.name}>
              {store.name}
            </p>
            {/* The builder has its own link to the store, next to Publish. */}
            {store.publishedRevId !== null && !fullBleed ? (
              // A phone has no room for it here: it is in the account menu.
              <Link
                href={`/s/${store.slug}`}
                className="inline-flex min-h-9 items-center justify-center gap-1.5 text-sm font-medium text-fg underline underline-offset-4 max-sm:hidden pointer-coarse:min-h-11"
              >
                <span>{copy.viewStore}</span>
                <ExternalLinkIcon className="size-4" />
              </Link>
            ) : null}
            <AccountMenu storeName={store.name} storeHref={store.publishedRevId === null ? null : `/s/${store.slug}`} />
          </div>
        </div>
      </header>
      {isDemo && !noticeDismissed ? (
        <DemoNotice
          fullBleed={fullBleed}
          onDismiss={() => {
            dismissDemoNotice();
            setNoticeDismissed(true);
          }}
        />
      ) : null}
      {fullBleed ? (
        <main id="main" className="flex min-h-0 w-full flex-1 flex-col">
          {children}
        </main>
      ) : (
        <main id="main" className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-6 sm:py-10">
          {children}
        </main>
      )}
    </div>
  );
}

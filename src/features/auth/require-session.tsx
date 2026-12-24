"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ErrorState, Skeleton } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { localPath } from "@/i18n/paths";
import { AUTH_COPY } from "./copy";
import { signInHref } from "./safe-next";
import { useSession } from "./session-provider";

// Guards private screens. A signed-out visitor is sent to sign-in with the path they wanted, in the language of the page.
// Nothing private renders until a demo or user session is confirmed: until then the page shows `fallback`.
export function RequireSession({ children, fallback = <SessionSkeleton /> }: Readonly<{ children: ReactNode; fallback?: ReactNode }>) {
  const { state, refresh } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const language = useLanguage();
  const copy = useCopy(AUTH_COPY).session;

  useEffect(() => {
    if (state.status !== "signed-out") return;
    if (state.ended === "by-user") router.replace(localPath(ROUTES.home, language));
    else router.replace(signInHref(`${pathname}${window.location.search}`, language));
  }, [state, pathname, router, language]);

  if (state.status === "loading" || state.status === "signed-out") return fallback;
  if (state.status === "error") {
    return (
      <div className="mx-auto w-full max-w-2xl px-6 py-16">
        <ErrorState headingLevel={1} title={copy.failed} text={copy.failedText} onRetry={() => void refresh()} />
      </div>
    );
  }
  return children;
}

export function SessionSkeleton() {
  const copy = useCopy(AUTH_COPY).session;
  return (
    <div role="status" aria-label={copy.checking} className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-12">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

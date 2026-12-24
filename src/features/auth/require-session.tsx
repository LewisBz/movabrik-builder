"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ErrorState, Skeleton } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { signInHref } from "./safe-next";
import { useSession } from "./session-provider";

// Guards private screens. A signed-out visitor is sent to sign-in with the path they wanted.
// Nothing private renders until a demo or user session is confirmed: until then the page shows `fallback`.
export function RequireSession({ children, fallback = <SessionSkeleton /> }: Readonly<{ children: ReactNode; fallback?: ReactNode }>) {
  const { state, refresh } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (state.status !== "signed-out") return;
    if (state.ended === "by-user") router.replace(ROUTES.home);
    else router.replace(signInHref(`${pathname}${window.location.search}`));
  }, [state, pathname, router]);

  if (state.status === "loading" || state.status === "signed-out") return fallback;
  if (state.status === "error") {
    return (
      <div className="mx-auto w-full max-w-2xl px-6 py-16">
        <ErrorState
          headingLevel={1}
          title="We could not check your session"
          text="Check your connection, then try again."
          onRetry={() => void refresh()}
        />
      </div>
    );
  }
  return children;
}

export function SessionSkeleton() {
  return (
    <div role="status" aria-label="Checking your session" className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-12">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

"use client";

import { usePathname } from "next/navigation";
import { Logo, Skeleton } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { useCopy } from "@/i18n/language-context";
import { SHELL_COPY } from "./copy";

// The dashboard before its data arrives. It is in the first HTML of the page, so the brand and the shape of the
// screen show at once on a slow phone, and the real header takes its place without moving anything.
export function FrameSkeleton() {
  const copy = useCopy(SHELL_COPY);
  const fullBleed = usePathname() === ROUTES.builder;
  return (
    <div className={fullBleed ? "flex h-dvh flex-col" : "flex min-h-full flex-1 flex-col"}>
      <header className="shrink-0 border-b border-border bg-surface">
        <div
          className={`flex min-h-11 items-center gap-x-4 px-4 sm:min-h-12 sm:px-6 lg:gap-x-6 pointer-coarse:sm:min-h-13 ${fullBleed ? "w-full" : "mx-auto max-w-6xl"}`}
        >
          <Logo className="shrink-0 text-base" />
          <Skeleton className="h-4 w-16 max-sm:hidden" />
          <Skeleton className="h-4 w-16 max-sm:hidden" />
          <Skeleton className="h-4 w-16 max-sm:hidden" />
        </div>
      </header>
      <div role="status" aria-label={copy.loading} className="flex min-h-0 flex-1 flex-col">
        {fullBleed ? (
          <div className="flex min-h-0 flex-1 gap-4 p-4">
            <Skeleton className="h-full w-80 shrink-0 max-lg:hidden" />
            <Skeleton className="h-full flex-1" />
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
            <Skeleton className="h-9 w-48" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-72 w-full" />
          </div>
        )}
      </div>
    </div>
  );
}

import Link from "next/link";
import { ButtonLink, Logo } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { LandingDemoButton } from "@/features/auth/landing-demo-button";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <Link href={ROUTES.home} aria-label="Movabrik Builder, home" className="inline-flex min-h-11 min-w-11 shrink-0 items-center">
          <Logo className="text-base max-sm:[&>span]:hidden" />
        </Link>
        <nav aria-label="Account" className="flex items-center gap-2">
          <ButtonLink href={ROUTES.login} variant="ghost" size="sm">
            Sign in
          </ButtonLink>
          <LandingDemoButton size="sm" variant="secondary" />
        </nav>
      </div>
    </header>
  );
}

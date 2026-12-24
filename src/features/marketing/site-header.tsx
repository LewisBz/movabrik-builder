import Link from "next/link";
import { ButtonLink, Logo } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { LandingDemoButton } from "@/features/auth/landing-demo-button";
import type { Language } from "@/i18n/language";
import { LanguageLink } from "@/i18n/language-link";
import { localPath } from "@/i18n/paths";
import { CHROME_COPY } from "./copy";

export function SiteHeader({ language }: { readonly language: Language }) {
  const copy = CHROME_COPY[language];
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-6">
        <Link href={localPath(ROUTES.home, language)} aria-label={copy.home} className="inline-flex min-h-11 min-w-11 shrink-0 items-center">
          <Logo className="text-base max-sm:[&>span]:hidden" />
        </Link>
        <nav aria-label={copy.account} className="flex items-center gap-1 sm:gap-2">
          <LanguageLink />
          <ButtonLink href={localPath(ROUTES.login, language)} variant="ghost" size="sm" className="max-sm:px-1.5 max-sm:text-xs">
            {copy.signIn}
          </ButtonLink>
          <LandingDemoButton size="sm" variant="secondary" className="max-sm:px-1.5 max-sm:text-xs" />
        </nav>
      </div>
    </header>
  );
}

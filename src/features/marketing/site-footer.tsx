import Link from "next/link";
import { Logo } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import type { Language } from "@/i18n/language";
import { localPath } from "@/i18n/paths";
import { CHROME_COPY } from "./copy";

const LINK = "inline-flex min-h-8 items-center text-fg-muted hover:text-fg pointer-coarse:min-h-11";

export function SiteFooter({ language }: { readonly language: Language }) {
  const copy = CHROME_COPY[language].footer;
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-8 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-3">
          <Logo className="text-base" />
          <p className="max-w-xs text-sm text-fg-muted">{copy.text}</p>
        </div>
        <nav aria-label={copy.label} className="grid grid-cols-2 gap-x-10 gap-y-1 text-sm sm:grid-cols-3">
          <a href="#example" className={LINK}>{copy.example}</a>
          <a href="#how-it-works" className={LINK}>{copy.howItWorks}</a>
          <a href="#plans" className={LINK}>{copy.plans}</a>
          <Link href={localPath(ROUTES.login, language)} className={LINK}>{copy.signIn}</Link>
          <Link href={localPath(ROUTES.signup, language)} className={LINK}>{copy.createAccount}</Link>
          <Link href={localPath(ROUTES.forgotPassword, language)} className={LINK}>{copy.forgotPassword}</Link>
        </nav>
      </div>
      <p className="border-t border-border px-6 py-4 text-center text-sm text-fg-subtle">{copy.copyright(new Date().getFullYear())}</p>
    </footer>
  );
}

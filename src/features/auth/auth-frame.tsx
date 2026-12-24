import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { CHROME_COPY } from "@/features/marketing/copy";
import { exampleStores } from "@/features/marketing/examples";
import { BrowserBar, FramedStore } from "@/features/marketing/framed-store";
import type { Language } from "@/i18n/language";
import { PageLanguage } from "@/i18n/language-context";
import { LanguageLink } from "@/i18n/language-link";
import { localPath } from "@/i18n/paths";
import { AUTH_COPY } from "./copy";
import { SessionBoundary } from "./session-boundary";

// The form on one side and, on wide screens, an example of what the account is for on the other.
export function AuthFrame({ language, children }: Readonly<{ language: Language; children: ReactNode }>) {
  const copy = AUTH_COPY[language].frame;
  const example = exampleStores(language)[0];
  const preview = CHROME_COPY[language].example;
  return (
    <PageLanguage language={language}>
      <div lang={language} className="contents">
        <SessionBoundary>
          <div className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <div className="flex min-w-0 flex-col">
              <header className="flex items-center justify-between gap-2 px-6 py-3">
                <Link href={localPath(ROUTES.home, language)} aria-label={copy.home} className="inline-flex min-h-11 items-center">
                  <Logo />
                </Link>
                <LanguageLink />
              </header>
              <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 pt-4 pb-12 lg:justify-center">
                {children}
              </main>
            </div>
            {example ? (
              <aside aria-label={copy.aside} className="hidden min-w-0 flex-col gap-4 border-l border-border bg-surface-sunken pt-12 pl-12 lg:flex">
                <p className="pr-12 font-display text-2xl font-semibold text-balance text-fg">{copy.pitch}</p>
                <p className="text-sm text-fg-muted">{copy.caption}</p>
                <figure
                  aria-label={preview.preview(example.store.name)}
                  className="flex flex-1 flex-col overflow-hidden rounded-tl-card border-t border-l border-border-strong bg-surface"
                >
                  <BrowserBar label={preview.browser} />
                  <FramedStore example={example} className="min-h-96 flex-1" />
                </figure>
              </aside>
            ) : null}
          </div>
        </SessionBoundary>
      </div>
    </PageLanguage>
  );
}

import type { ReactNode } from "react";
import { EarlyPressScript } from "@/features/early-press/early-press-script";
import type { Language } from "@/i18n/language";
import { PageLanguage } from "@/i18n/language-context";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

// The header, the footer and the early press script of the public landing, in one language. The element with `lang`
// tells the page's own language, because the document of the server says English.
export function MarketingFrame({ language, children }: Readonly<{ language: Language; children: ReactNode }>) {
  return (
    <PageLanguage language={language}>
      <div lang={language} className="contents">
        <EarlyPressScript />
        <div className="flex min-h-full flex-1 flex-col">
          <SiteHeader language={language} />
          {children}
          <SiteFooter language={language} />
        </div>
      </div>
    </PageLanguage>
  );
}

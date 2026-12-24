"use client";

import { ButtonLink } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { SYSTEM_COPY } from "@/features/marketing/system-copy";
import { localPath } from "@/i18n/paths";
import { PreferredLanguage, useCopy, useLanguage } from "@/i18n/language-context";

export default function NotFound() {
  return (
    <PreferredLanguage>
      <NotFoundContent />
    </PreferredLanguage>
  );
}

// The address of a missing page does not name a language, so the language is the one chosen in this browser.
function NotFoundContent() {
  const language = useLanguage();
  const copy = useCopy(SYSTEM_COPY).notFound;
  return (
    <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-6 py-16">
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-4xl font-semibold text-balance text-fg sm:text-5xl">{copy.title}</h1>
        <p className="text-lg text-fg-muted">{copy.text}</p>
      </div>
      <div>
        <ButtonLink href={localPath(ROUTES.home, language)} variant="secondary">
          {copy.home}
        </ButtonLink>
      </div>
    </main>
  );
}

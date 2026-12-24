"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/ui";
import { SYSTEM_COPY } from "@/features/marketing/system-copy";
import { PreferredLanguage, useCopy } from "@/i18n/language-context";

export default function ErrorPage({
  error,
  retry,
}: Readonly<{
  error: Error & { digest?: string };
  retry: () => void;
}>) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <PreferredLanguage>
      <ErrorContent retry={retry} />
    </PreferredLanguage>
  );
}

// The address of this page does not name a language, so the language is the one chosen in this browser.
function ErrorContent({ retry }: Readonly<{ retry: () => void }>) {
  const copy = useCopy(SYSTEM_COPY).error;
  return (
    <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-16">
      <ErrorState headingLevel={1} title={copy.title} text={copy.text} onRetry={retry} />
    </main>
  );
}

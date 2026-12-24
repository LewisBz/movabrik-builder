"use client";

import { ErrorState } from "@/components/ui";
import { fontClassNames } from "./fonts";
import "./globals.css";

export default function GlobalError({
  retry,
}: Readonly<{
  error: Error & { digest?: string };
  retry: () => void;
}>) {
  return (
    <html lang="en" className={`${fontClassNames} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-canvas font-sans text-fg">
        <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-16">
          <ErrorState
            headingLevel={1}
            title="Something went wrong"
            text="The application could not load. Try again."
            onRetry={retry}
          />
        </main>
      </body>
    </html>
  );
}

"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/ui";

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
    <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-16">
      <ErrorState
        headingLevel={1}
        title="Something went wrong"
        text="An unexpected error occurred. Try again."
        onRetry={retry}
      />
    </main>
  );
}

"use client";

import { useEffect } from "react";
import { StoreTrouble } from "./store-trouble";

export default function StoreError({ error, reset }: Readonly<{ error: Error & { digest?: string }; reset: () => void }>) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-16">
      <StoreTrouble onRetry={reset} />
    </main>
  );
}

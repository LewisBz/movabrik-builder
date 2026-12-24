"use client";

import { useEffect } from "react";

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
    <main
      id="main"
      className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 px-6 py-16"
    >
      <h1 className="text-4xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="text-lg text-zinc-600">An unexpected error occurred. Try again.</p>
      <button
        type="button"
        onClick={() => retry()}
        className="w-fit rounded bg-zinc-900 px-4 py-2 text-white"
      >
        Try again
      </button>
    </main>
  );
}

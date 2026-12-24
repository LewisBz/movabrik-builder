"use client";

import "./globals.css";

export default function GlobalError({
  retry,
}: Readonly<{
  error: Error & { digest?: string };
  retry: () => void;
}>) {
  return (
    <html lang="en">
      <body className="flex min-h-full flex-col font-sans text-zinc-900">
        <main
          id="main"
          className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 px-6 py-16"
        >
          <h1 className="text-4xl font-semibold tracking-tight">Something went wrong</h1>
          <p className="text-lg text-zinc-600">The application could not load. Try again.</p>
          <button
            type="button"
            onClick={() => retry()}
            className="w-fit rounded bg-zinc-900 px-4 py-2 text-white"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}

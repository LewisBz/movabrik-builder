"use client";

// Sample only: fails while the server renders the page and works in the browser.
export function ThrowsOnServer() {
  if (typeof window === "undefined") throw new Error("Sample: a client component nested in a block failed on the server");
  return <span>Rendered in the browser</span>;
}

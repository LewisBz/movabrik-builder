"use client";

import { useEffect, useState } from "react";

// What the page knows while a build runs: that it started, and how long it has taken. It does not claim
// to know which step the assistant is on, so the steps below are described as a plan, not as progress.
export function BuildTimer({ startedAt }: { readonly startedAt?: number | undefined }) {
  // A build found on coming back has been running since `startedAt`; a new one starts now.
  const [started] = useState(() => startedAt ?? Date.now());
  const [seconds, setSeconds] = useState(() => Math.floor((Date.now() - started) / 1000));

  useEffect(() => {
    const id = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [started]);

  // Only the start is announced: a screen reader would otherwise read out every second.
  return (
    <p className="text-sm text-fg-muted">
      <span role="status">Building your store</span>
      <span aria-hidden="true">
        {" "}for <span className="tabular-nums">{seconds}</span> s
      </span>
    </p>
  );
}

export function BuildPlan() {
  return (
    <div className="flex flex-col gap-2 rounded-card border border-border bg-surface-sunken p-4 text-sm text-fg-muted">
      <p className="font-medium text-fg">Your text is kept while we build.</p>
      <p>This usually takes a few seconds. The steps are:</p>
      <ol className="list-decimal pl-5">
        <li>Send your request.</li>
        <li>The assistant writes the store.</li>
        <li>We check it against your products and show it in the preview.</li>
      </ol>
    </div>
  );
}

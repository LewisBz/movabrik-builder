"use client";

import { useEffect, useState } from "react";

// What the page knows while a build runs: that it started, and how long it has taken. It does not claim
// to know which step the assistant is on, so the steps below are described as a plan, not as progress.
export function BuildTimer() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const id = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <p role="status" className="text-sm text-fg-muted">
      Working for{" "}
      <span aria-live="off" className="tabular-nums">
        {seconds}
      </span>{" "}
      s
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

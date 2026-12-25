"use client";

import { useEffect, useState } from "react";
import { useCopy } from "@/i18n/language-context";
import { ASSISTANT_COPY } from "./assistant-copy";

// What the page knows while a build runs: that it started, and how long it has taken. It does not claim
// to know which step the assistant is on, so the steps below are described as a plan, not as progress.
export function BuildTimer({ startedAt, label }: { readonly startedAt?: number | undefined; readonly label?: string }) {
  const copy = useCopy(ASSISTANT_COPY);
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
      <span role="status">{label ?? copy.buildingYourStore}</span>
      <span aria-hidden="true">
        {" "}
        {copy.timerFor} <span className="tabular-nums">{seconds}</span> {copy.timerUnit}
      </span>
    </p>
  );
}

export function BuildPlan() {
  const copy = useCopy(ASSISTANT_COPY);
  return (
    <div className="flex flex-col gap-2 rounded-card border border-border bg-surface-sunken p-4 text-sm text-fg-muted">
      <p className="font-medium text-fg">{copy.planKept}</p>
      <p>{copy.planTakes}</p>
      <ol className="list-decimal pl-5">
        <li>{copy.planSend}</li>
        <li>{copy.planWrites}</li>
        <li>{copy.planCheck}</li>
      </ol>
    </div>
  );
}

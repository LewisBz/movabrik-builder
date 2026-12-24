"use client";

import type { MouseEvent, ReactNode } from "react";

const NAVIGATING = "a[href], button, [role='button']";

// Preview keeps the look of links and buttons, but a click or Enter on them does nothing.
// The wrapper uses display: contents so it adds no layout of its own.
export function PreviewGuard({ enabled, children }: { readonly enabled: boolean; readonly children: ReactNode }) {
  return (
    <div className="contents" onClickCapture={enabled ? preventNavigation : undefined}>
      {children}
    </div>
  );
}

function preventNavigation(event: MouseEvent<HTMLDivElement>): void {
  const target = event.target;
  if (target instanceof Element && target.closest(NAVIGATING)) event.preventDefault();
}

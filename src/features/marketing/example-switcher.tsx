"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";

export interface SwitcherExample {
  readonly key: string;
  readonly label: string;
  readonly request: string;
  // The framed store, rendered on the server.
  readonly preview: ReactNode;
}

// The request text shows first, then the store follows it. Delay plus transition stay under 400 ms.
const STORE_DELAY_MS = 150;

const TRANSITION_CSS = `
.example-store { view-transition-name: example-store; }
::view-transition-old(example-store), ::view-transition-new(example-store) { animation-duration: 200ms; animation-timing-function: cubic-bezier(0.2, 0, 0, 1); }
::view-transition-old(root), ::view-transition-new(root) { animation: none; }
@keyframes request-in { from { opacity: 0; transform: translateY(4px); } }
@media (prefers-reduced-motion: no-preference) { .request-in { animation: request-in 150ms cubic-bezier(0.2, 0, 0, 1); } }
`;

function motionAllowed(): boolean {
  return typeof window.matchMedia === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// The first screen of the landing: the pitch and the example requests on one side, the store on the other.
export function ExampleSwitcher({ intro, examples }: { readonly intro: ReactNode; readonly examples: readonly SwitcherExample[] }) {
  const [requested, setRequested] = useState(0);
  const [shown, setShown] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function choose(position: number) {
    window.clearTimeout(timer.current);
    setRequested(position);
    if (!motionAllowed()) {
      setShown(position);
      return;
    }
    timer.current = window.setTimeout(() => {
      if (typeof document.startViewTransition !== "function") setShown(position);
      else document.startViewTransition(() => flushSync(() => setShown(position)));
    }, STORE_DELAY_MS);
  }

  return (
    <div className="grid gap-x-8 gap-y-4 lg:gap-y-5 lg:grid-cols-[calc(var(--hero-gutter)+28rem)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr]">
      <style href="example-switcher" precedence="default">
        {TRANSITION_CSS}
      </style>
      <div className="px-6 lg:pr-0 lg:pl-(--hero-gutter)">{intro}</div>

      <div className="flex flex-col gap-3 px-6 lg:pr-0 lg:pl-(--hero-gutter)">
        <div role="group" aria-label="Example requests" className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
          {examples.map((item, position) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={position === requested}
              onClick={() => choose(position)}
              className={`min-h-10 rounded-control border px-2 text-sm leading-tight font-medium sm:px-3 transition-colors duration-fast ease-out pointer-coarse:min-h-11 ${
                position === requested
                  ? "border-ink bg-ink text-on-ink"
                  : "border-border-strong bg-surface text-fg hover:bg-surface-sunken"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {/* Every request is stacked in one cell, so the tallest one sets the height and nothing below moves. */}
        <div className="grid border-l-2 border-accent pl-3">
          {examples.map((item, position) => (
            <p
              key={item.key}
              data-testid={position === requested ? "current-request" : undefined}
              aria-hidden={position === requested ? undefined : true}
              className={`col-start-1 row-start-1 text-base text-fg ${position === requested ? "request-in" : "invisible"}`}
            >
              &ldquo;{item.request}&rdquo;
            </p>
          ))}
        </div>
      </div>

      <div className="example-store min-w-0 px-4 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:pr-0 lg:pl-0">
        {examples[shown]?.preview}
      </div>

      <p className="px-6 text-sm text-fg-muted lg:col-start-1 lg:row-start-3 lg:pr-0 lg:pl-(--hero-gutter)">
        An example request and the store built from it with the builder&apos;s own blocks. It is a preview: its links and
        buttons do not work.
      </p>
    </div>
  );
}

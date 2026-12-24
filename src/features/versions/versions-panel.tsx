"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Badge, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import type { GatewayError } from "@/contract";
import { describeError } from "@/config/errors";
import { exactDate, relativeTime } from "./relative-time";
import { groupRowsByDay, type VersionRow } from "./revision-rows";

export interface VersionsPanelProps {
  // Undefined until the first list arrives.
  readonly rows: readonly VersionRow[] | undefined;
  readonly error: GatewayError | undefined;
  readonly onRetry: () => void;
  // The version on show, or null for the draft.
  readonly viewingId: string | null;
  readonly onSelect: (row: VersionRow) => void;
}

const CLOCK_MS = 15_000;

// The current time, renewed while the list is open so "2 minutes ago" stays true.
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), CLOCK_MS);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

// The history of the store, newest first. Selecting a version only shows it; the draft changes when it is restored.
export function VersionsPanel({ rows, error, onRetry, viewingId, onSelect }: VersionsPanelProps) {
  const container = useRef<HTMLDivElement>(null);
  const headingBase = useId();
  const now = useNow();

  if (rows === undefined && error !== undefined) {
    const copy = describeError(error);
    return (
      <div className="p-4 sm:p-6">
        <ErrorState title="The versions could not be loaded" text={`${copy.title}. ${copy.action}`} onRetry={onRetry} headingLevel={2} />
      </div>
    );
  }

  if (rows === undefined) {
    return (
      <div role="status" aria-label="Loading versions" className="flex flex-col gap-2 p-4 sm:p-6">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="p-4 sm:p-6">
        <EmptyState title="No versions yet" text="Each build and each save is kept here as a version." />
      </div>
    );
  }

  const groups = groupRowsByDay(rows, new Date(now));
  const current = rows.find((row) => (viewingId === null ? row.isDraft : row.id === viewingId));
  const announcement = current
    ? `${viewingId === null ? "Showing the draft" : "Viewing an earlier version"}: ${current.summary}, ${exactDate(current.time)}`
    : "";

  // Arrow keys, Home and End move between versions. Tab still leaves the list in the usual way.
  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(container.current?.querySelectorAll<HTMLButtonElement>("button[data-version-row]") ?? []);
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index === -1) return;
    const target = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      Home: 0,
      End: buttons.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    buttons[Math.min(buttons.length - 1, Math.max(0, target))]?.focus();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="px-4 pt-4 text-sm text-fg-muted sm:px-6">Every build and save is kept as a version. Restore any of them in one click.</p>
      <div ref={container} onKeyDown={moveFocus} className="min-h-0 flex-1 overflow-y-auto px-2 pb-4 sm:px-4">
        {groups.map((group, groupIndex) => (
          <section key={group.key} aria-labelledby={`${headingBase}-${groupIndex}`}>
            <h3 id={`${headingBase}-${groupIndex}`} className="px-2 pt-4 pb-2 text-sm font-medium text-fg-muted">
              {group.label}
            </h3>
            <ul className="flex flex-col gap-1">
              {group.rows.map((row) => {
                const selected = current?.id === row.id;
                const time = relativeTime(row.time, now);
                return (
                  <li key={row.id}>
                    <button
                      type="button"
                      data-version-row
                      aria-current={selected ? "true" : undefined}
                      onClick={() => onSelect(row)}
                      className={`flex w-full min-w-0 flex-col gap-1.5 rounded-control border-y border-r px-3 py-2.5 text-left transition-colors duration-fast ease-out hover:bg-surface-sunken pointer-coarse:min-h-11 ${
                        selected ? "border-l-2 border-l-accent border-y-border-strong border-r-border-strong bg-surface-sunken" : "border-l-2 border-l-transparent border-y-transparent border-r-transparent"
                      }`}
                    >
                      {/* Time and author always on the left, the state of the version always on the right. */}
                      <span className="flex min-h-6 items-center gap-2 text-xs text-fg-subtle">
                        <Badge>{row.authorType === "AI" ? "AI" : "Manual"}</Badge>
                        <time dateTime={row.createdAt} title={exactDate(row.time)} className="truncate">
                          {time}
                        </time>
                        <span className="ml-auto flex shrink-0 gap-1">
                          {row.isDraft ? <Badge>Draft</Badge> : null}
                          {row.isPublished ? <Badge>Published</Badge> : null}
                          {selected && viewingId !== null ? <Badge tone="accent">Viewing</Badge> : null}
                        </span>
                      </span>
                      <span className="min-w-0 font-medium break-words text-fg">{row.summary}</span>
                      <span className="line-clamp-2 text-sm break-words text-fg-muted">{row.message}</span>
                      {row.problem === null ? null : <span className="text-sm text-danger-text">{row.problem}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

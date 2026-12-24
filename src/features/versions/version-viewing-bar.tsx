"use client";

import { Button } from "@/components/ui";
import { exactDate } from "./relative-time";
import type { VersionRow } from "./revision-rows";

// Shown above the preview while an earlier version is open. It says what is on screen and what the buttons do.
export function ViewingBar({
  row,
  restoring,
  waiting,
  onRestore,
  onBack,
}: {
  readonly row: VersionRow | undefined;
  readonly restoring: boolean;
  // A build or a publication is running: restoring has to wait for it.
  readonly waiting: boolean;
  readonly onRestore: () => void;
  readonly onBack: () => void;
}) {
  const restorable = row !== undefined && row.snapshot !== null && !row.isDraft;
  return (
    <section aria-label="Viewing an earlier version" className="flex flex-col gap-2 border-b border-border bg-surface px-3 py-2 sm:gap-3 sm:px-6 sm:py-3">
      <div className="flex min-w-0 flex-col sm:gap-1">
        <p className="text-sm font-medium text-fg sm:text-base">Viewing an earlier version</p>
        <p className="text-xs text-fg-muted sm:text-sm">
          {row === undefined ? "Saved earlier." : `Saved ${exactDate(row.time)}.`} Restoring changes the design, not the product prices.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" loading={restoring} disabled={!restorable || restoring || waiting} title={waiting ? "Wait for the current change to finish" : undefined} onClick={onRestore}>
          Restore this version
        </Button>
        <Button size="sm" variant="secondary" disabled={restoring} onClick={onBack}>
          Back to the draft
        </Button>
      </div>
      {restorable && row.problem !== null ? <p className="text-sm text-fg-muted">{row.problem}</p> : null}
      {restorable || row === undefined ? null : (
        <p className="text-sm text-danger-text">
          This version cannot be restored: {row.isDraft ? "it is already the draft." : (row.problem ?? "it cannot be checked.")}
        </p>
      )}
    </section>
  );
}

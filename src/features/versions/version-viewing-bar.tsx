"use client";

import { Button } from "@/components/ui";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { exactDate } from "./relative-time";
import type { VersionRow } from "./revision-rows";
import { VIEWING_COPY } from "./panel-copy";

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
  const language = useLanguage();
  const copy = useCopy(VIEWING_COPY);
  const restorable = row !== undefined && row.snapshot !== null && !row.isDraft;
  return (
    <section aria-label={copy.title} className="flex flex-col gap-2 border-b border-border bg-surface px-3 py-2 sm:gap-3 sm:px-6 sm:py-3">
      <div className="flex min-w-0 flex-col sm:gap-1">
        <p className="text-sm font-medium text-fg sm:text-base">{copy.title}</p>
        <p className="text-xs text-fg-muted sm:text-sm">
          {row === undefined ? copy.savedEarlier : copy.saved(exactDate(row.time, language))} {copy.restoringNote}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" loading={restoring} disabled={!restorable || restoring || waiting} title={waiting ? copy.waitForChange : undefined} onClick={onRestore}>
          {copy.restore}
        </Button>
        <Button size="sm" variant="secondary" disabled={restoring} onClick={onBack}>
          {copy.backToDraft}
        </Button>
      </div>
      {restorable && row.problem !== null ? <p className="text-sm text-fg-muted">{row.problem}</p> : null}
      {restorable || row === undefined ? null : (
        <p className="text-sm text-danger-text">
          {copy.cannotRestore(row.isDraft ? copy.alreadyDraft : (row.problem ?? copy.cannotCheck))}
        </p>
      )}
    </section>
  );
}

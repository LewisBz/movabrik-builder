"use client";

import { useState } from "react";
import { Button, Dialog } from "@/components/ui";
import { exactDate } from "@/features/versions/relative-time";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { WORKSPACE_COPY } from "./workspace-copy";
import type { UnsavedRecord } from "./unsaved-store";

// The choice about edits left behind. Editing waits for it, so neither copy can overwrite the other unnoticed.
export function RecoveryDialog({
  record,
  draftMoved,
  onRecover,
  onDiscard,
}: {
  readonly record: UnsavedRecord | null;
  // The draft changed since these edits were made.
  readonly draftMoved: boolean;
  readonly onRecover: () => void;
  readonly onDiscard: () => void;
}) {
  const language = useLanguage();
  const copy = useCopy(WORKSPACE_COPY);
  // Browsers may close a dialog on a second Escape whatever it says, so a closed one is opened again.
  const [attempt, setAttempt] = useState(0);
  const wrong = record?.edits.drafts.length ?? 0;
  return (
    <Dialog
      key={attempt}
      open={record !== null}
      dismissible={false}
      title={copy.recoverTitle}
      description={record === null ? undefined : copy.recoverText(exactDate(record.savedAt, language))}
      onClose={() => setAttempt((count) => count + 1)}
      footer={
        <>
          <Button variant="secondary" onClick={onDiscard}>
            {copy.discardThem}
          </Button>
          <Button data-autofocus onClick={onRecover}>
            {copy.recoverChanges}
          </Button>
        </>
      }
    >
      {draftMoved ? <p className="text-sm text-fg">{copy.movedNote}</p> : null}
      {wrong > 0 ? <p className="text-sm text-fg-muted">{wrong === 1 ? copy.oneWrongField : copy.wrongFields(wrong)}</p> : null}
    </Dialog>
  );
}

"use client";

import { useState } from "react";
import { Button, Dialog } from "@/components/ui";
import { exactDate } from "@/features/versions/relative-time";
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
  // Browsers may close a dialog on a second Escape whatever it says, so a closed one is opened again.
  const [attempt, setAttempt] = useState(0);
  const wrong = record?.edits.drafts.length ?? 0;
  return (
    <Dialog
      key={attempt}
      open={record !== null}
      dismissible={false}
      title="Recover your unsaved changes?"
      description={record === null ? undefined : `Edits from ${exactDate(record.savedAt)} were not saved. They are kept in this browser.`}
      onClose={() => setAttempt((count) => count + 1)}
      footer={
        <>
          <Button variant="secondary" onClick={onDiscard}>
            Discard them
          </Button>
          <Button data-autofocus onClick={onRecover}>
            Recover changes
          </Button>
        </>
      }
    >
      {draftMoved ? (
        <p className="text-sm text-fg">The store was saved again after these edits. Recovering shows your copy, and saving it will ask what to keep.</p>
      ) : null}
      {wrong > 0 ? (
        <p className="text-sm text-fg-muted">
          {wrong === 1 ? "One field still needs a fix; its text comes back as you left it." : `${wrong} fields still need a fix; their text comes back as you left it.`}
        </p>
      ) : null}
    </Dialog>
  );
}

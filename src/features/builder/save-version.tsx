"use client";

import { useState } from "react";
import { Button, ConfirmDialog, Dialog, Field, Input, Notice } from "@/components/ui";
import { LIMITS, type Result } from "@/contract";
import { checkText } from "./field-rules";

export interface SaveVersionProps {
  // Unsaved changes exist.
  readonly dirty: boolean;
  // Why a version cannot be saved right now, or null.
  readonly blocker: string | null;
  // Used as the note when the user leaves it empty.
  readonly defaultNote: string;
  readonly busy: boolean;
  // Saves the draft as a new version on top of the draft the editor started from.
  readonly onSave: (note: string) => Promise<Result<unknown>>;
  // Saves the same edits on top of the newest draft, after a conflict.
  readonly onSaveOnTop: (note: string) => Promise<Result<unknown>>;
  // Reads the newest draft. The unsaved edits are kept as a recovery copy first.
  readonly onLoadLatest: () => void;
  readonly onDiscard: () => void;
  // The buttons leave with the changes, so focus needs another place to go.
  readonly onSettled: () => void;
}

type Problem = { readonly kind: "conflict" } | { readonly kind: "failed" } | null;

// The save controls of the top bar, there only while something is unsaved. Save version opens a dialog with an
// optional note; Discard changes asks first. A narrow screen shows the first word of each.
export function SaveVersion(props: SaveVersionProps) {
  const { dirty, blocker, defaultNote, busy, onSave, onSaveOnTop, onLoadLatest, onDiscard, onSettled } = props;
  const [open, setOpen] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [note, setNote] = useState(defaultNote);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const noteCheck = checkText(LIMITS.revisionMessage, note.trim() === "" ? defaultNote : note);
  const saveBlocked = blocker;
  const disabled = pending || busy;

  function openDialog() {
    if (saveBlocked !== null) return;
    setNote(defaultNote);
    setProblem(null);
    setOpen(true);
  }

  async function run(action: (text: string) => Promise<Result<unknown>>) {
    if (!noteCheck.ok || pending) return;
    setPending(true);
    setProblem(null);
    const result = await action(noteCheck.value);
    setPending(false);
    if (result.ok) {
      setOpen(false);
      onSettled();
      return;
    }
    setProblem(result.error.code === "CONFLICT" ? { kind: "conflict" } : { kind: "failed" });
  }

  return (
    <>
      {dirty ? (
        <>
          <Button variant="secondary" size="sm" disabled={saveBlocked !== null || disabled} title={saveBlocked ?? undefined} onClick={openDialog}>
            <span>
              Save <span className="max-sm:sr-only">version</span>
            </span>
          </Button>
          <Button variant="ghost" size="sm" disabled={disabled} onClick={() => setDiscarding(true)}>
            <span>
              Discard <span className="max-sm:sr-only">changes</span>
            </span>
          </Button>
        </>
      ) : null}

      <Dialog
        open={open}
        title="Save version"
        description="Saves your edits as a new version in the history. The draft and the published store do not change until you publish."
        onClose={() => !pending && setOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            {/* After a conflict saving the same way cannot work: the choice is in the notice. */}
            {problem?.kind === "conflict" ? null : (
              <Button onClick={() => void run(onSave)} disabled={!noteCheck.ok || disabled}>
                {pending ? "Saving" : "Save version"}
              </Button>
            )}
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field
            label="Note"
            optional
            counter
            maxLength={LIMITS.revisionMessage.max}
            softLimit
            error={noteCheck.ok ? undefined : noteCheck.message}
            hint={noteCheck.ok && note.trim() === "" ? `Leave empty to use: ${defaultNote}` : "Shown in the version history."}
          >
            <Input value={note} onChange={(event) => setNote(event.target.value)} disabled={pending} />
          </Field>
          {problem?.kind === "conflict" ? (
            <Notice tone="warning" title="A newer version was saved elsewhere">
              <p>Your edits are kept. Load the latest version, or save your edits on top of it as a new version.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setOpen(false);
                    onLoadLatest();
                  }}
                >
                  Load latest version
                </Button>
                <Button size="sm" onClick={() => void run(onSaveOnTop)} disabled={!noteCheck.ok || disabled}>
                  Save my edits on top
                </Button>
              </div>
            </Notice>
          ) : null}
          {problem?.kind === "failed" ? (
            <Notice tone="danger" title="The version was not saved">
              <p>Your edits are kept. Check your connection, then try again.</p>
              <div className="mt-3">
                <Button size="sm" variant="secondary" onClick={() => void run(onSave)} disabled={disabled}>
                  Try again
                </Button>
              </div>
            </Notice>
          ) : null}
        </div>
      </Dialog>

      <ConfirmDialog
        open={discarding}
        title="Discard your unsaved changes?"
        description="The edits since the last saved version are removed. This cannot be undone."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        tone="danger"
        onConfirm={() => {
          setDiscarding(false);
          onDiscard();
          onSettled();
        }}
        onCancel={() => setDiscarding(false)}
      />
    </>
  );
}

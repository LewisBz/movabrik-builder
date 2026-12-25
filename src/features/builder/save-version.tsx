"use client";

import { useState } from "react";
import { Button, ConfirmDialog, Dialog, Field, Input, Notice } from "@/components/ui";
import { wasRefused } from "@/config/refused";
import { LIMITS, type Result } from "@/contract";
import { useLanguage } from "@/i18n/language-context";
import { checkText } from "./field-rules";
import { SAVE_VERSION_COPY } from "./save-version-copy";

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

// The second word of a button. It is only read aloud where the bar has no room for it: up to a small tablet, and on a
// computer or a tablet lying down that is not wide enough for the whole bar.
const SECOND_WORD = "max-md:sr-only lg:max-[1179px]:sr-only";

type Problem = { readonly kind: "conflict" } | { readonly kind: "failed"; readonly refused: boolean } | null;

// The save controls of the top bar, there only while something is unsaved. Save version opens a dialog with an
// optional note; Discard changes asks first. A narrow screen shows the first word of each.
export function SaveVersion(props: SaveVersionProps) {
  const { dirty, blocker, defaultNote, busy, onSave, onSaveOnTop, onLoadLatest, onDiscard, onSettled } = props;
  const language = useLanguage();
  const copy = SAVE_VERSION_COPY[language];
  const [open, setOpen] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [note, setNote] = useState(defaultNote);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const noteCheck = checkText(LIMITS.revisionMessage, note.trim() === "" ? defaultNote : note, language);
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
    setProblem(result.error.code === "CONFLICT" ? { kind: "conflict" } : { kind: "failed", refused: wasRefused(result.error) });
  }

  return (
    <>
      {dirty ? (
        <>
          <Button variant="secondary" size="sm" className="max-[359px]:px-2" disabled={saveBlocked !== null || disabled} title={saveBlocked ?? undefined} onClick={openDialog}>
            <span>
              {copy.save} <span className={SECOND_WORD}>{copy.version}</span>
            </span>
          </Button>
          <Button variant="ghost" size="sm" className="max-[359px]:px-2" disabled={disabled} onClick={() => setDiscarding(true)}>
            <span>
              {copy.discard} <span className={SECOND_WORD}>{copy.changes}</span>
            </span>
          </Button>
        </>
      ) : null}

      <Dialog
        open={open}
        title={copy.dialogTitle}
        description={copy.dialogText}
        onClose={() => !pending && setOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              {copy.cancel}
            </Button>
            {/* After a conflict saving the same way cannot work: the choice is in the notice. */}
            {problem?.kind === "conflict" ? null : (
              <Button onClick={() => void run(onSave)} disabled={!noteCheck.ok || disabled}>
                {pending ? copy.saving : copy.saveVersion}
              </Button>
            )}
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field
            label={copy.note}
            optional
            counter
            maxLength={LIMITS.revisionMessage.max}
            softLimit
            error={noteCheck.ok ? undefined : noteCheck.message}
            hint={noteCheck.ok && note.trim() === "" ? copy.leaveEmpty(defaultNote) : copy.shownInHistory}
          >
            <Input value={note} onChange={(event) => setNote(event.target.value)} disabled={pending} />
          </Field>
          {problem?.kind === "conflict" ? (
            <Notice tone="warning" title={copy.conflictTitle}>
              <p>{copy.conflictText}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setOpen(false);
                    onLoadLatest();
                  }}
                >
                  {copy.loadLatest}
                </Button>
                <Button size="sm" onClick={() => void run(onSaveOnTop)} disabled={!noteCheck.ok || disabled}>
                  {copy.saveOnTop}
                </Button>
              </div>
            </Notice>
          ) : null}
          {problem?.kind === "failed" ? (
            <Notice tone="danger" title={copy.failedTitle}>
              <p>{problem.refused ? copy.refusedText : copy.failedText}</p>
              <div className="mt-3">
                <Button size="sm" variant="secondary" onClick={() => void run(onSave)} disabled={disabled}>
                  {copy.tryAgain}
                </Button>
              </div>
            </Notice>
          ) : null}
        </div>
      </Dialog>

      <ConfirmDialog
        open={discarding}
        title={copy.discardTitle}
        description={copy.discardText}
        confirmLabel={copy.discardConfirm}
        cancelLabel={copy.keepEditing}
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

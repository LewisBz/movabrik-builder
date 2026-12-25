import { Button } from "@/components/ui";
import { useCopy } from "@/i18n/language-context";
import { ASSISTANT_COPY } from "./assistant-copy";
import { snapshotKey, type AssistantAnswer } from "./editor-state";
import type { StoreSnapshot } from "@/contract";

// What the assistant did with a request for one change, in its own words, and the way back.
export function AnswerCard({
  answer,
  snapshot,
  onUndo,
}: {
  readonly answer: AssistantAnswer;
  readonly snapshot: StoreSnapshot;
  // Null when the last step of the history cannot be undone now.
  readonly onUndo: (() => void) | null;
}) {
  const copy = useCopy(ASSISTANT_COPY);
  const { change } = answer;
  const isThere = (store: StoreSnapshot) => snapshotKey(store) === snapshotKey(snapshot);
  const undone = change !== null && isThere(change.before);
  return (
    <section aria-labelledby="result-title" className="flex min-w-0 shrink-0 flex-col items-start gap-2">
      <h2 id="result-title" tabIndex={-1} className="text-base font-semibold text-fg">
        {change === null ? copy.nothingChanged : copy.changeMade}
      </h2>
      <p className="line-clamp-2 break-words text-sm text-fg-muted" title={answer.prompt}>
        &ldquo;{answer.prompt}&rdquo;
      </p>
      <p className="break-words text-sm text-fg">{undone ? copy.undone : answer.reply}</p>
      {/* Only while the store is the one that this change left: undo takes back the last step, whatever it was. */}
      {change !== null && onUndo !== null && isThere(change.after) ? (
        <Button variant="secondary" size="sm" onClick={onUndo}>
          {copy.undo}
        </Button>
      ) : null}
    </section>
  );
}

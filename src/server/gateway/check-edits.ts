import { isDeepStrictEqual } from "node:util";
import { validateSnapshot, type ProposeEditsInput } from "@/contract";
import { MANUAL_EDITS_COPY } from "@/features/builder/manual-edits-copy";
import { applyStoreEdits } from "@/features/builder/store-edits";
import type { EditCheck } from "@/server/modules/generation";

// Makes the changes on a copy with the code that the editor runs, so what passes here also works there. The reasons are in
// the language of the screen, because the owner may read them.
export function checkEditsOn(
  { snapshot, language }: Pick<ProposeEditsInput, "snapshot" | "language">,
  productIds: readonly string[],
  photoIds: readonly string[],
): EditCheck {
  const copy = MANUAL_EDITS_COPY[language];
  return (edits) => {
    const result = applyStoreEdits(snapshot, edits, productIds, language);
    if (!result.ok) return { path: `edits.${result.index}`, message: result.reason };
    // The reply says that something changed, and it would not be true.
    if (edits.length > 0 && isDeepStrictEqual(result.snapshot, snapshot)) return { path: "edits", message: copy.sameStore };
    // The editor cannot know whose photo it is.
    return validateSnapshot(result.snapshot, productIds, photoIds).ok ? null : { path: "edits", message: copy.notAllowed };
  };
}

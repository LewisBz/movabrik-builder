import { textSchema, type Range } from "@/contract";

// The text of one form field, checked against the contract's limits. The trimmed value is what the snapshot keeps.
export type TextCheck = { readonly ok: true; readonly value: string } | { readonly ok: false; readonly message: string };

export function checkText(range: Range, text: string): TextCheck {
  const parsed = textSchema(range).safeParse(text);
  if (parsed.success) return { ok: true, value: parsed.data };
  if (text.trim().length < range.min) {
    return { ok: false, message: range.min <= 1 ? "Write something here." : `Write at least ${range.min} characters.` };
  }
  return { ok: false, message: `Keep it to ${range.max} characters or fewer.` };
}

// A field whose text does not pass the rules. It lives in the form and in the local recovery copy, never in the snapshot.
export interface InvalidDraft {
  readonly key: string;
  readonly sectionId: string;
  readonly field: string;
  readonly label: string;
  readonly text: string;
  readonly message: string;
}

export function fieldKey(sectionId: string, field: string): string {
  return `${sectionId}.${field}`;
}

// Wrong texts are addressed by position in a list. When an item goes, its text goes with it and the ones after it
// move up, so no typed text is lost or handed to a neighbour.
export function removeListDrafts(
  drafts: Readonly<Record<string, InvalidDraft>>,
  list: string,
  removed: number,
): Readonly<Record<string, InvalidDraft>> {
  const prefix = `${list}.`;
  return Object.fromEntries(
    Object.values(drafts).flatMap((draft) => {
      if (!draft.key.startsWith(prefix)) return [[draft.key, draft]];
      const [position = "", ...rest] = draft.key.slice(prefix.length).split(".");
      const index = Number(position);
      if (index === removed) return [];
      if (index < removed) return [[draft.key, draft]];
      const key = `${prefix}${[index - 1, ...rest].join(".")}`;
      const field = draft.field.replace(`.${index}.`, `.${index - 1}.`);
      const label = draft.label.replace(` ${index + 1} `, ` ${index} `);
      return [[key, { ...draft, key, field, label }]];
    }),
  );
}

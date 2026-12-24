import { textSchema, type Range } from "@/contract";
import type { Language } from "@/i18n/language";
import { FIELD_COPY } from "./field-copy";

// Why a text is not accepted. It is kept as this value, not as a sentence, so the message follows the language.
export type FieldProblem =
  | { readonly kind: "empty" }
  | { readonly kind: "too-short"; readonly min: number }
  | { readonly kind: "too-long"; readonly max: number }
  | { readonly kind: "rejected" };

// The text of one form field, checked against the contract's limits. The trimmed value is what the snapshot keeps.
export type FieldCheck = { readonly ok: true; readonly value: string } | { readonly ok: false; readonly problem: FieldProblem };

export function checkField(range: Range, text: string): FieldCheck {
  const parsed = textSchema(range).safeParse(text);
  if (parsed.success) return { ok: true, value: parsed.data };
  if (text.trim().length < range.min) {
    return { ok: false, problem: range.min <= 1 ? { kind: "empty" } : { kind: "too-short", min: range.min } };
  }
  return { ok: false, problem: { kind: "too-long", max: range.max } };
}

export function fieldProblemText(problem: FieldProblem, language: Language = "en"): string {
  const copy = FIELD_COPY[language];
  switch (problem.kind) {
    case "empty":
      return copy.empty;
    case "too-short":
      return copy.tooShort(problem.min);
    case "too-long":
      return copy.tooLong(problem.max);
    case "rejected":
      return copy.rejected;
  }
}

export function checkText(
  range: Range,
  text: string,
  language: Language = "en",
): { readonly ok: true; readonly value: string } | { readonly ok: false; readonly message: string } {
  const checked = checkField(range, text);
  return checked.ok ? checked : { ok: false, message: fieldProblemText(checked.problem, language) };
}

// A field whose text does not pass the rules. It lives in the form and in the local recovery copy, never in the snapshot.
// It holds the problem, not its sentence, so the message is written in the language of the screen when it is shown.
export interface InvalidDraft {
  readonly key: string;
  readonly sectionId: string;
  readonly field: string;
  readonly text: string;
  readonly problem: FieldProblem;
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
      return [[key, { ...draft, key, field }]];
    }),
  );
}

import type { StoreRevision, StoreSnapshot } from "@/contract";
import { LOCALES, type Language } from "@/i18n/language";
import { ROW_COPY } from "./row-copy";
import { noteText, summaryText } from "./summary-text";
import { featuredProblems, readStoredSnapshot } from "@/features/blocks/stored-snapshot";

export interface VersionRow {
  readonly id: string;
  readonly summary: string;
  readonly message: string;
  readonly authorType: StoreRevision["authorType"];
  readonly createdAt: string;
  readonly time: number;
  readonly isDraft: boolean;
  readonly isPublished: boolean;
  // What can be shown of the version. Null when nothing can: it stays listed, but cannot be shown or restored.
  readonly snapshot: StoreSnapshot | null;
  readonly problem: string | null;
}

export interface VersionRowsInput {
  readonly revisions: readonly StoreRevision[];
  readonly draftRevId: string;
  readonly publishedRevId: string | null;
  readonly productIds: readonly string[];
  readonly language?: Language;
}

// Newest first. Each version says whether it is the draft and whether it is published, and whether it can be shown.
export function buildVersionRows({ revisions, draftRevId, publishedRevId, productIds, language = "en" }: VersionRowsInput): VersionRow[] {
  return revisions
    .map((revision, index) => ({ revision, index, time: Date.parse(revision.createdAt) }))
    .sort((a, b) => (b.time - a.time) || (a.index - b.index))
    .map(({ revision, time }) => {
      const snapshot = readStoredSnapshot(revision.snapshot);
      return {
        id: revision.id,
        summary: summaryText(revision.diffSummary, language),
        message: noteText(revision.message, language),
        authorType: revision.authorType,
        createdAt: revision.createdAt,
        time,
        isDraft: revision.id === draftRevId,
        isPublished: revision.id === publishedRevId,
        snapshot,
        problem: problemOf(revision.snapshot, snapshot, productIds, language),
      };
    });
}

function problemOf(stored: StoreSnapshot, readable: StoreSnapshot | null, productIds: readonly string[], language: Language): string | null {
  const copy = ROW_COPY[language];
  if (readable === null) {
    return copy.unreadable;
  }
  if (readable.sections.length < stored.sections.length) {
    return copy.partly;
  }
  // The history only asks whether a product exists, so every known one counts as priced.
  const known = productIds.map((id) => ({ id, price: 1 }));
  if (featuredProblems(readable, known).missing > 0) {
    return copy.missingProduct;
  }
  return null;
}

export interface DayGroup {
  readonly key: string;
  readonly label: string;
  readonly rows: readonly VersionRow[];
}

// Rows arrive newest first, so each group is contiguous. Today and Yesterday read better than a date.
export function groupRowsByDay(rows: readonly VersionRow[], now: Date, language: Language = "en"): DayGroup[] {
  const copy = ROW_COPY[language];
  const today = startOfDay(now);
  const yesterday = today - 86_400_000;
  const groups: { key: string; label: string; rows: VersionRow[] }[] = [];
  for (const row of rows) {
    const day = startOfDay(new Date(row.time));
    const key = String(day);
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.rows.push(row);
      continue;
    }
    const label =
      day === today
        ? copy.today
        : day === yesterday
          ? copy.yesterday
          : new Date(day).toLocaleDateString(LOCALES[language], { year: "numeric", month: "short", day: "numeric" });
    groups.push({ key, label, rows: [row] });
  }
  return groups;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

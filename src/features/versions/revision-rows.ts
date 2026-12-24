import type { StoreRevision, StoreSnapshot } from "@/contract";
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
}

// Newest first. Each version says whether it is the draft and whether it is published, and whether it can be shown.
export function buildVersionRows({ revisions, draftRevId, publishedRevId, productIds }: VersionRowsInput): VersionRow[] {
  return revisions
    .map((revision, index) => ({ revision, index, time: Date.parse(revision.createdAt) }))
    .sort((a, b) => (b.time - a.time) || (a.index - b.index))
    .map(({ revision, time }) => {
      const snapshot = readStoredSnapshot(revision.snapshot);
      return {
        id: revision.id,
        summary: revision.diffSummary,
        message: revision.message,
        authorType: revision.authorType,
        createdAt: revision.createdAt,
        time,
        isDraft: revision.id === draftRevId,
        isPublished: revision.id === publishedRevId,
        snapshot,
        problem: problemOf(revision.snapshot, snapshot, productIds),
      };
    });
}

function problemOf(stored: StoreSnapshot, readable: StoreSnapshot | null, productIds: readonly string[]): string | null {
  if (readable === null) {
    return "This version does not match the current store format. You can see it in the list, but not preview or restore it.";
  }
  if (readable.sections.length < stored.sections.length) {
    return "Part of this version does not match the current store format. Those sections are left out.";
  }
  // The history only asks whether a product exists, so every known one counts as priced.
  const known = productIds.map((id) => ({ id, price: 1 }));
  if (featuredProblems(readable, known).missing > 0) {
    return "Features a product that is no longer in your catalogue. Visitors will not see it.";
  }
  return null;
}

export interface DayGroup {
  readonly key: string;
  readonly label: string;
  readonly rows: readonly VersionRow[];
}

// Rows arrive newest first, so each group is contiguous. Today and Yesterday read better than a date.
export function groupRowsByDay(rows: readonly VersionRow[], now: Date, locale = "en-US"): DayGroup[] {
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
        ? "Today"
        : day === yesterday
          ? "Yesterday"
          : new Date(day).toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" });
    groups.push({ key, label, rows: [row] });
  }
  return groups;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

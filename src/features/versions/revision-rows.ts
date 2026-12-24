import { validateSnapshot, type StoreRevision, type StoreSnapshot } from "@/contract";

export interface VersionRow {
  readonly id: string;
  readonly summary: string;
  readonly message: string;
  readonly authorType: StoreRevision["authorType"];
  readonly createdAt: string;
  readonly time: number;
  readonly isDraft: boolean;
  readonly isPublished: boolean;
  // Null when the version no longer passes validation: it stays listed, but cannot be shown or restored.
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
      const checked = validateSnapshot(revision.snapshot, productIds);
      return {
        id: revision.id,
        summary: revision.diffSummary,
        message: revision.message,
        authorType: revision.authorType,
        createdAt: revision.createdAt,
        time,
        isDraft: revision.id === draftRevId,
        isPublished: revision.id === publishedRevId,
        snapshot: checked.ok ? checked.data : null,
        problem: checked.ok ? null : problemOf(checked.issues.map((issue) => issue.message)),
      };
    });
}

function problemOf(messages: readonly string[]): string {
  if (messages.some((message) => message.includes("not in the catalogue"))) {
    return "Uses a product that is no longer in your catalogue. You can see it in the list, but not preview or restore it.";
  }
  return "This version does not match the current store format. You can see it in the list, but not preview or restore it.";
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

import type { Section } from "./sections";
import type { StoreSnapshot } from "./snapshot";

export function summarizeDiff(previous: StoreSnapshot | null, next: StoreSnapshot): string {
  if (previous === null) return `Created · ${pluralise(next.sections.length, "section")}`;

  const parts: string[] = [];
  if (previous.language !== next.language) parts.push("Language changed");
  if (canonical(previous.theme) !== canonical(next.theme)) parts.push("Theme updated");

  const before = new Map(previous.sections.map((section) => [section.id, section]));
  const after = new Map(next.sections.map((section) => [section.id, section]));

  const added = next.sections.filter((section) => !before.has(section.id)).length;
  const removed = previous.sections.filter((section) => !after.has(section.id)).length;
  if (added > 0) parts.push(`+${pluralise(added, "section")}`);
  if (removed > 0) parts.push(`-${pluralise(removed, "section")}`);

  const keptBefore = previous.sections.filter((section) => after.has(section.id)).map((section) => section.id);
  const keptAfter = next.sections.filter((section) => before.has(section.id)).map((section) => section.id);
  if (keptBefore.join("\u0000") !== keptAfter.join("\u0000")) parts.push("Sections reordered");

  const edited = next.sections.filter((section) => {
    const earlier = before.get(section.id);
    return earlier !== undefined && canonical(earlier) !== canonical(section);
  }).length;
  if (edited > 0) parts.push(`Edited ${pluralise(edited, "section")}`);

  return parts.length > 0 ? parts.join(" · ") : "No changes";
}

function pluralise(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function canonical(value: Section | StoreSnapshot["theme"]): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return Object.fromEntries(entries.map(([key, item]) => [key, sortKeys(item)]));
  }
  return value;
}

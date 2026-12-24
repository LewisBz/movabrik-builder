import { z } from "zod";
import { StoreSnapshotSchema, validateSnapshot, type StoreSnapshot } from "@/contract";
import { dropMissingProducts } from "@/features/blocks/stored-snapshot";
import type { InvalidDraft } from "./field-rules";

// The unsaved edits of one store, kept in this browser so leaving the editor does not lose them. A store belongs to
// one account, so keying by store keeps them away from every other account. Each tab writes its own record, so two
// tabs never overwrite or delete each other's work. Everything read back is validated before it is used.

const KEY_PREFIX = "movabrik-builder:unsaved:";

const ProblemSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("empty") }),
  z.object({ kind: z.literal("too-short"), min: z.number().int().min(0).max(10_000) }),
  z.object({ kind: z.literal("too-long"), max: z.number().int().min(0).max(10_000) }),
  z.object({ kind: z.literal("rejected") }),
]);

const DraftSchema = z.object({
  key: z.string().max(200),
  sectionId: z.string().max(64),
  field: z.string().max(80),
  text: z.string().max(10_000),
  problem: ProblemSchema,
});

const RecordSchema = z.object({
  savedAt: z.number(),
  baseRevisionId: z.string().max(64),
  edited: z.boolean(),
  snapshot: z.unknown(),
  drafts: z.array(DraftSchema).max(100),
});

export interface UnsavedEdits {
  // The version the edits were made on.
  readonly baseRevisionId: string;
  // Whether the snapshot differs from that version. When it does not, only the field texts are worth bringing back.
  readonly edited: boolean;
  readonly snapshot: StoreSnapshot;
  readonly drafts: readonly InvalidDraft[];
}

export interface UnsavedRecord {
  readonly tabId: string;
  readonly savedAt: number;
  readonly edits: UnsavedEdits;
}

function storageOf(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function keyOf(storeId: string, tabId: string): string {
  return `${KEY_PREFIX}${storeId}:${tabId}`;
}

export function writeUnsaved(storeId: string, tabId: string, edits: UnsavedEdits, storage: Storage | null = storageOf(), now = Date.now()): boolean {
  if (storage === null) return false;
  try {
    storage.setItem(keyOf(storeId, tabId), JSON.stringify({ savedAt: now, ...edits }));
    return true;
  } catch {
    // A full or blocked store is not fatal: the edits stay on screen.
    return false;
  }
}

export function clearUnsaved(storeId: string, tabId: string, storage: Storage | null = storageOf()): void {
  try {
    storage?.removeItem(keyOf(storeId, tabId));
  } catch {
    // Nothing to clear when the browser refuses storage.
  }
}

function parseRecord(raw: string | null, productIds: readonly string[]): Omit<UnsavedRecord, "tabId"> | null {
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const record = RecordSchema.safeParse(parsed);
  if (!record.success) return null;
  // A product that left the catalogue must not cost the rest of the edits.
  const shaped = StoreSnapshotSchema.safeParse(record.data.snapshot);
  if (!shaped.success) return null;
  const checked = validateSnapshot(dropMissingProducts(shaped.data, productIds), productIds);
  if (!checked.ok) return null;
  const { savedAt, baseRevisionId, edited, drafts } = record.data;
  return { savedAt, edits: { baseRevisionId, edited, snapshot: checked.data, drafts } };
}

// Every readable record of one store, newest first. A damaged one is ignored, never applied.
export function listUnsaved(storeId: string, productIds: readonly string[], storage: Storage | null = storageOf()): readonly UnsavedRecord[] {
  if (storage === null) return [];
  const prefix = keyOf(storeId, "");
  const found: UnsavedRecord[] = [];
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key === null || !key.startsWith(prefix)) continue;
      const record = parseRecord(storage.getItem(key), productIds);
      if (record !== null) found.push({ tabId: key.slice(prefix.length), ...record });
    }
  } catch {
    return [];
  }
  return found.sort((a, b) => b.savedAt - a.savedAt);
}

// The record to offer: this tab's own, else the newest one whose tab is gone. A tab still open keeps its own.
export function pickRecovery(records: readonly UnsavedRecord[], ownTabId: string, openTabIds: ReadonlySet<string>): UnsavedRecord | null {
  return records.find((record) => record.tabId === ownTabId) ?? records.find((record) => !openTabIds.has(record.tabId)) ?? null;
}

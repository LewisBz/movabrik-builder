import { randomUUID } from "node:crypto";
import {
  CreateStoreSchema,
  RevisionRefSchema,
  SaveRevisionSchema,
  UpdateStoreSettingsSchema,
  createDefaultSnapshot,
  summarizeDiff,
  validateSnapshot,
  type Currency,
  type Result,
  type SaveRevisionInput,
  type Store,
  type StoreRevision,
  type StoreSnapshot,
} from "@/contract";
import type { Database, Queryable } from "@/server/shared/database";
import type { OwnedStore, OwnedStoreId } from "@/server/shared/owned-store";
import { fail, ok } from "@/server/shared/result";
import * as repository from "./repository";
import type { PublishedRevision, RevisionPointer } from "./repository";
import { createSlug } from "./slug";

const DEFAULT_CURRENCY: Currency = "COP";

export interface StoresDeps {
  readonly db: Database;
  // Which products a snapshot may feature. The catalog module answers it.
  readonly listProductIds: (db: Queryable, storeId: OwnedStoreId) => Promise<string[]>;
}

export interface RevisionRef {
  readonly storeId: string;
  readonly revisionId: string;
}

export type Stores = ReturnType<typeof createStores>;

export function createStores({ db, listProductIds }: StoresDeps) {
  // Adds a revision and makes it the draft. The caller holds the lock on the store.
  async function commitRevision(
    tx: Queryable,
    store: OwnedStore,
    input: { readonly authorType: StoreRevision["authorType"]; readonly message: string; readonly snapshot: StoreSnapshot },
  ): Promise<StoreRevision> {
    const parent = await repository.findSnapshot(tx, store.id, store.draftRevId);
    const revision = await repository.insertRevision(tx, {
      id: randomUUID(),
      storeId: store.id,
      parentRevId: store.draftRevId,
      authorType: input.authorType,
      message: input.message,
      diffSummary: summarizeDiff(parent, input.snapshot),
      snapshot: input.snapshot,
    });
    await repository.movePointer(tx, store.id, "draft", revision.id);
    return revision;
  }

  async function movePointer(userId: string, input: RevisionRef, pointer: RevisionPointer): Promise<Result<Store>> {
    const parsed = RevisionRefSchema.safeParse(input);
    if (!parsed.success) return fail("VALIDATION");
    const store = await repository.findOwnedStore(db, userId, parsed.data.storeId);
    if (!store) return fail("NOT_FOUND");
    const moved = await repository.movePointer(db, store.id, pointer, parsed.data.revisionId);
    return moved ? ok(moved) : fail("NOT_FOUND");
  }

  return {
    async findMine(userId: string): Promise<Result<Store | null>> {
      return ok(await repository.findStoreByOwner(db, userId));
    },

    // Proves that the user owns the store. A store of someone else looks the same as one that does not exist.
    async authorize(userId: string, storeId: string): Promise<Result<OwnedStore>> {
      const store = await repository.findOwnedStore(db, userId, storeId);
      return store ? ok(store) : fail("NOT_FOUND");
    },

    async create(userId: string, input: { readonly name: string }): Promise<Result<OwnedStore>> {
      const parsed = CreateStoreSchema.safeParse(input);
      if (!parsed.success) return fail("VALIDATION");
      const { name } = parsed.data;
      return db.transact(async (tx) => {
        const draftRevId = randomUUID();
        const store = await repository.insertStore(tx, {
          id: randomUUID(),
          ownerId: userId,
          slug: createSlug(name),
          name,
          currency: DEFAULT_CURRENCY,
          draftRevId,
        });
        if (!store) return fail("CONFLICT");
        const snapshot = createDefaultSnapshot(name);
        await repository.insertRevision(tx, {
          id: draftRevId,
          storeId: store.id,
          parentRevId: null,
          authorType: "MANUAL",
          message: "Initial draft",
          diffSummary: summarizeDiff(null, snapshot),
          snapshot,
        });
        return ok(store);
      });
    },

    async updateSettings(
      userId: string,
      input: { readonly storeId: string; readonly name?: string; readonly whatsappPhone?: string | null },
    ): Promise<Result<Store>> {
      const parsed = UpdateStoreSettingsSchema.safeParse(input);
      if (!parsed.success) return fail("VALIDATION");
      const { storeId, name, whatsappPhone } = parsed.data;
      return db.transact(async (tx) => {
        const store = await repository.findOwnedStore(tx, userId, storeId, { lock: true });
        if (!store) return fail("NOT_FOUND");
        const updated = await repository.updateSettings(tx, store.id, {
          name: name ?? store.name,
          whatsappPhone: whatsappPhone === undefined ? store.whatsappPhone : whatsappPhone,
        });
        return updated ? ok(updated) : fail("NOT_FOUND");
      });
    },

    async saveRevision(
      userId: string,
      input: SaveRevisionInput,
      authorType: StoreRevision["authorType"] = "MANUAL",
    ): Promise<Result<StoreRevision>> {
      const parsed = SaveRevisionSchema.safeParse(input);
      if (!parsed.success) return fail("VALIDATION");
      const { storeId, parentRevId, snapshot, message } = parsed.data;
      return db.transact(async (tx) => {
        // The lock makes a second save wait, and then see that the draft has moved.
        const store = await repository.findOwnedStore(tx, userId, storeId, { lock: true });
        if (!store) return fail("NOT_FOUND");
        const checked = validateSnapshot(snapshot, await listProductIds(tx, store.id));
        if (!checked.ok) return fail("VALIDATION");
        if (store.draftRevId !== parentRevId) return fail("CONFLICT");
        return ok(await commitRevision(tx, store, { authorType, message, snapshot: checked.data }));
      });
    },

    async listRevisions(storeId: OwnedStoreId): Promise<Result<StoreRevision[]>> {
      return ok(await repository.listRevisions(db, storeId));
    },

    restoreRevision: (userId: string, input: RevisionRef) => movePointer(userId, input, "draft"),
    publishRevision: (userId: string, input: RevisionRef) => movePointer(userId, input, "published"),

    findPublished: (slug: string): Promise<PublishedRevision | null> => repository.findPublished(db, slug),
  };
}

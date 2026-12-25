import { randomUUID } from "node:crypto";
import { MAX_PHOTOS_PER_STORE, inspectPhoto, type Photo, type PhotoId, type Result } from "@/contract";
import type { Database, Queryable } from "@/server/shared/database";
import type { OwnedStoreId } from "@/server/shared/owned-store";
import { fail, ok } from "@/server/shared/result";
import * as repository from "./repository";
import type { PhotoStorage } from "./storage";

export type Photos = ReturnType<typeof createPhotos>;

export interface PhotosDeps {
  readonly db: Database;
  readonly storage: PhotoStorage;
}

export function createPhotos({ db, storage }: PhotosDeps) {
  return {
    async list(storeId: OwnedStoreId): Promise<Result<Photo[]>> {
      return ok(await repository.listPhotos(db, storeId));
    },

    async upload(storeId: OwnedStoreId, bytes: Uint8Array): Promise<Result<Photo>> {
      const file = inspectPhoto(bytes);
      if (!file) return fail("VALIDATION");
      // Before storing the file. Two uploads at once can pass the maximum by one, which harms nobody.
      if ((await repository.countPhotos(db, storeId)) >= MAX_PHOTOS_PER_STORE) return fail("CONFLICT");
      const id: PhotoId = `photo-${randomUUID().replaceAll("-", "")}`;
      // The file goes first, so a photo in the list always has one.
      await storage.put(id, bytes, file.contentType);
      try {
        return ok(await repository.insertPhoto(db, storeId, { id, bytes: bytes.length, ...file }));
      } catch (error) {
        await storage.remove(id).catch(() => console.error("photo left without a row", { id }));
        throw error;
      }
    },

    // These two take the caller's connection, so they can take part in its transaction.
    listIds: (tx: Queryable, storeId: OwnedStoreId): Promise<string[]> => repository.listPhotoIds(tx, storeId),
    has: (tx: Queryable, storeId: OwnedStoreId, photoId: string): Promise<boolean> => repository.hasPhoto(tx, storeId, photoId),
  };
}

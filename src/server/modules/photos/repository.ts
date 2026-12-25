import type { Photo, PhotoFile, PhotoId } from "@/contract";
import type { Queryable } from "@/server/shared/database";
import type { OwnedStoreId } from "@/server/shared/owned-store";

interface PhotoRow {
  readonly public_id: PhotoId;
  readonly store_id: string;
  readonly width: number;
  readonly height: number;
  readonly created_at: Date;
}

const COLUMNS = "public_id, store_id, width, height, created_at";

function toPhoto(row: PhotoRow): Photo {
  return { id: row.public_id, storeId: row.store_id, width: row.width, height: row.height, createdAt: row.created_at.toISOString() };
}

// The id of a row is a UUID v7, which follows the order of creation.
export async function listPhotos(db: Queryable, storeId: OwnedStoreId): Promise<Photo[]> {
  const rows = await db.query<PhotoRow>(`select ${COLUMNS} from media_assets where store_id = $1 order by id desc`, [storeId]);
  return rows.map(toPhoto);
}

export async function listPhotoIds(db: Queryable, storeId: OwnedStoreId): Promise<string[]> {
  const rows = await db.query<{ public_id: string }>("select public_id from media_assets where store_id = $1", [storeId]);
  return rows.map((row) => row.public_id);
}

export async function countPhotos(db: Queryable, storeId: OwnedStoreId): Promise<number> {
  const [row] = await db.query<{ total: number }>("select count(*)::int as total from media_assets where store_id = $1", [storeId]);
  return row?.total ?? 0;
}

export async function hasPhoto(db: Queryable, storeId: OwnedStoreId, photoId: string): Promise<boolean> {
  const rows = await db.query("select 1 from media_assets where store_id = $1 and public_id = $2", [storeId, photoId]);
  return rows.length > 0;
}

export async function insertPhoto(
  db: Queryable,
  storeId: OwnedStoreId,
  photo: PhotoFile & { readonly id: PhotoId; readonly bytes: number },
): Promise<Photo> {
  const [row] = await db.query<PhotoRow>(
    `insert into media_assets (store_id, public_id, content_type, bytes, width, height)
     values ($1, $2, $3, $4, $5, $6) returning ${COLUMNS}`,
    [storeId, photo.id, photo.contentType, photo.bytes, photo.width, photo.height],
  );
  if (!row) throw new Error("the photo was not recorded");
  return toPhoto(row);
}

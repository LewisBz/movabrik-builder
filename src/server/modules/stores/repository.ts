import type { Currency, Store, StoreRevision, StoreSnapshot } from "@/contract";
import type { Queryable } from "@/server/shared/database";
import type { OrganizationId } from "@/server/shared/organization";
import type { OwnedStore, OwnedStoreId } from "@/server/shared/owned-store";

interface StoreRow {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly currency: Currency;
  readonly whatsapp_phone: string | null;
  readonly draft_rev_id: string;
  readonly published_rev_id: string | null;
}

interface RevisionRow {
  readonly id: string;
  readonly store_id: string;
  readonly parent_rev_id: string | null;
  readonly author_type: StoreRevision["authorType"];
  readonly message: string;
  readonly diff_summary: string;
  // Every snapshot was validated before it was written, and revisions cannot be updated.
  readonly snapshot: StoreSnapshot;
  readonly created_at: Date;
}

const STORE_COLUMNS = "id, slug, name, currency, whatsapp_phone, draft_rev_id, published_rev_id";
const REVISION_COLUMNS = "id, store_id, parent_rev_id, author_type, message, diff_summary, snapshot, created_at";

function toStore(row: StoreRow): Store {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    currency: row.currency,
    whatsappPhone: row.whatsapp_phone,
    draftRevId: row.draft_rev_id,
    publishedRevId: row.published_rev_id,
  };
}

function toRevision(row: RevisionRow): StoreRevision {
  return {
    id: row.id,
    storeId: row.store_id,
    parentRevId: row.parent_rev_id,
    authorType: row.author_type,
    message: row.message,
    diffSummary: row.diff_summary,
    snapshot: row.snapshot,
    createdAt: row.created_at.toISOString(),
  };
}

// The policies already hide the stores of other organizations. The queries say it again, so the separation also
// holds for a database role that policies do not apply to.
const IN_ORGANIZATION = "organization_id = public.current_organization_id()";

export async function findOnlyStore(db: Queryable): Promise<Store | null> {
  const [row] = await db.query<StoreRow>(`select ${STORE_COLUMNS} from stores where ${IN_ORGANIZATION}`);
  return row ? toStore(row) : null;
}

// The ownership check of the whole server: the one place that turns an id into an OwnedStoreId.
export async function findOwnedStore(
  db: Queryable,
  storeId: string,
  options: { readonly lock?: boolean } = {},
): Promise<OwnedStore | null> {
  const [row] = await db.query<StoreRow>(
    `select ${STORE_COLUMNS} from stores where id = $1 and ${IN_ORGANIZATION}${options.lock ? " for update" : ""}`,
    [storeId],
  );
  return row ? (toStore(row) as OwnedStore) : null;
}

export interface NewStore {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly currency: Currency;
  readonly draftRevId: string;
}

// Returns null when the organization already has a store.
export async function insertStore(db: Queryable, store: NewStore): Promise<OwnedStore | null> {
  const [row] = await db.query<StoreRow>(
    `insert into stores (id, slug, name, currency, draft_rev_id) values ($1, $2, $3, $4, $5)
     on conflict (organization_id) do nothing returning ${STORE_COLUMNS}`,
    [store.id, store.slug, store.name, store.currency, store.draftRevId],
  );
  return row ? (toStore(row) as OwnedStore) : null;
}

export async function updateSettings(
  db: Queryable,
  storeId: OwnedStoreId,
  settings: { readonly name: string; readonly whatsappPhone: string | null },
): Promise<Store | null> {
  const [row] = await db.query<StoreRow>(
    `update stores set name = $2, whatsapp_phone = $3, updated_at = now() where id = $1 returning ${STORE_COLUMNS}`,
    [storeId, settings.name, settings.whatsappPhone],
  );
  return row ? toStore(row) : null;
}

export type RevisionPointer = "draft" | "published";

const POINTER_COLUMNS: Record<RevisionPointer, string> = { draft: "draft_rev_id", published: "published_rev_id" };

// Returns null when the revision is not one of this store's.
export async function movePointer(
  db: Queryable,
  storeId: OwnedStoreId,
  pointer: RevisionPointer,
  revisionId: string,
): Promise<Store | null> {
  const [row] = await db.query<StoreRow>(
    `update stores set ${POINTER_COLUMNS[pointer]} = $2, updated_at = now()
      where id = $1 and exists (select 1 from store_revisions r where r.store_id = $1 and r.id = $2)
      returning ${STORE_COLUMNS}`,
    [storeId, revisionId],
  );
  return row ? toStore(row) : null;
}

export type NewRevision = Omit<StoreRevision, "createdAt" | "storeId"> & { readonly storeId: OwnedStoreId };

export async function insertRevision(db: Queryable, revision: NewRevision): Promise<StoreRevision> {
  const [row] = await db.query<RevisionRow>(
    `insert into store_revisions (id, store_id, parent_rev_id, author_type, message, diff_summary, snapshot)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb) returning ${REVISION_COLUMNS}`,
    [
      revision.id,
      revision.storeId,
      revision.parentRevId,
      revision.authorType,
      revision.message,
      revision.diffSummary,
      JSON.stringify(revision.snapshot),
    ],
  );
  if (!row) throw new Error("the revision was not stored");
  return toRevision(row);
}

export async function findSnapshot(db: Queryable, storeId: OwnedStoreId, revisionId: string): Promise<StoreSnapshot | null> {
  const [row] = await db.query<Pick<RevisionRow, "snapshot">>(
    "select snapshot from store_revisions where store_id = $1 and id = $2",
    [storeId, revisionId],
  );
  return row?.snapshot ?? null;
}

export async function listRevisions(db: Queryable, storeId: OwnedStoreId): Promise<StoreRevision[]> {
  const rows = await db.query<RevisionRow>(
    `select ${REVISION_COLUMNS} from store_revisions where store_id = $1 order by sequence desc`,
    [storeId],
  );
  return rows.map(toRevision);
}

export interface PublishedRevision {
  readonly storeId: string;
  readonly slug: string;
  readonly name: string;
  readonly currency: Currency;
  readonly whatsappPhone: string | null;
  readonly snapshot: StoreSnapshot;
}

// Whose store is published at an address.
export async function findOrganizationAt(db: Queryable, slug: string): Promise<OrganizationId | null> {
  const [row] = await db.query<{ organization_id: OrganizationId }>(
    "select organization_id from stores where slug = $1 and published_rev_id is not null",
    [slug],
  );
  return row?.organization_id ?? null;
}

export async function findPublished(db: Queryable, slug: string): Promise<PublishedRevision | null> {
  const [row] = await db.query<StoreRow & Pick<RevisionRow, "snapshot">>(
    `select s.id, s.slug, s.name, s.currency, s.whatsapp_phone, r.snapshot
       from stores s join store_revisions r on r.store_id = s.id and r.id = s.published_rev_id
      where s.slug = $1`,
    [slug],
  );
  if (!row) return null;
  return {
    storeId: row.id,
    slug: row.slug,
    name: row.name,
    currency: row.currency,
    whatsappPhone: row.whatsapp_phone,
    snapshot: row.snapshot,
  };
}

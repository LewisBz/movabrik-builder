import type { Queryable } from "@/server/shared/database";
import type { OrganizationId } from "@/server/shared/organization";

export async function findOrganizationOf(db: Queryable, userId: string): Promise<OrganizationId | null> {
  const [row] = await db.query<{ organization_id: OrganizationId }>(
    "select organization_id from memberships where user_id = $1",
    [userId],
  );
  return row?.organization_id ?? null;
}

export async function insertOrganization(db: Queryable, name: string): Promise<OrganizationId> {
  const [row] = await db.query<{ id: OrganizationId }>("insert into organizations (name) values ($1) returning id", [name]);
  if (!row) throw new Error("the organization was not stored");
  return row.id;
}

// Returns false when the user already belongs to an organization.
export async function insertOwner(db: Queryable, organizationId: OrganizationId, userId: string): Promise<boolean> {
  const rows = await db.query(
    `insert into memberships (organization_id, user_id, role) values ($1, $2, 'OWNER')
     on conflict (user_id) do nothing returning user_id`,
    [organizationId, userId],
  );
  return rows.length > 0;
}

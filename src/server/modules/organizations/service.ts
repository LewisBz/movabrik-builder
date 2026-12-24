import type { Database } from "@/server/shared/database";
import type { OrganizationId } from "@/server/shared/organization";
import { fail, ok } from "@/server/shared/result";
import * as repository from "./repository";

export type Organizations = ReturnType<typeof createOrganizations>;

export function createOrganizations({ db }: { readonly db: Database }) {
  const findFor = (userId: string): Promise<OrganizationId | null> => repository.findOrganizationOf(db, userId);

  return {
    // The organization the user works in, or null before they open their first store.
    findFor,

    // The user's organization, created with them as its owner the first time.
    async openFor(userId: string, name: string): Promise<OrganizationId> {
      const existing = await findFor(userId);
      if (existing) return existing;
      const created = await db.transact(async (tx) => {
        const id = await repository.insertOrganization(tx, name);
        return (await repository.insertOwner(tx, id, userId)) ? ok(id) : fail("CONFLICT");
      });
      if (created.ok) return created.data;
      // Another request of the same user got there first.
      const winner = await findFor(userId);
      if (!winner) throw new Error("the organization was not created");
      return winner;
    },
  };
}

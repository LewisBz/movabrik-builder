import type pg from "pg";
import { createDatabases, type Databases } from "@/server/shared/database";
import { createDatabase } from "./setup.mjs";

export interface TestDatabase {
  readonly databases: Databases;
  // The bare connection, with the rights the app has in Amplify and no organization chosen.
  readonly pool: pg.Pool;
  readonly close: () => Promise<void>;
}

export async function createTestDatabase(options?: { readonly skipPolicies?: boolean }): Promise<TestDatabase> {
  const { pool, close } = await createDatabase(options);
  return { databases: createDatabases(async () => pool), pool, close };
}

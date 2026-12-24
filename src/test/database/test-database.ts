import { randomBytes } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { createDatabase, type Database } from "@/server/shared/database";

export interface TestDatabase {
  readonly db: Database;
  readonly pool: pg.Pool;
  readonly close: () => Promise<void>;
}

// Creates a database of its own on the server of TEST_DATABASE_URL, applies the real migrations and drops it at
// the end. It never touches a database that already exists.
export async function createTestDatabase(): Promise<TestDatabase> {
  const serverUrl = process.env.TEST_DATABASE_URL;
  if (!serverUrl) throw new Error("Set TEST_DATABASE_URL to a throwaway Postgres server. See docs/architecture.md.");

  const name = `movabrik_test_${randomBytes(6).toString("hex")}`;
  const admin = new pg.Client({ connectionString: serverUrl });
  await admin.connect();
  await admin.query(`create database ${name}`);

  const url = new URL(serverUrl);
  url.pathname = `/${name}`;
  const pool = new pg.Pool({ connectionString: url.toString(), max: 10 });
  const root = process.cwd();
  await pool.query(await readFile(path.join(root, "src/test/database/amplify-stand-in.sql"), "utf8"));
  const files = (await readdir(path.join(root, "migrations"))).filter((file) => file.endsWith(".sql")).sort();
  for (const file of files) await pool.query(await readFile(path.join(root, "migrations", file), "utf8"));

  return {
    db: createDatabase(async () => pool),
    pool,
    async close() {
      await pool.end();
      await connectionsClosed(admin, name);
      await admin.query(`drop database ${name}`);
      await admin.end();
    },
  };
}

// pool.end() returns before the server has closed every connection, and an open one blocks the drop.
async function connectionsClosed(admin: pg.Client, name: string): Promise<void> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const { rowCount } = await admin.query("select 1 from pg_stat_activity where datname = $1", [name]);
    if (rowCount === 0) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

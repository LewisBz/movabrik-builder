// Creates a throwaway database with the real migrations, on the Postgres server of TEST_DATABASE_URL. It never
// touches a database that already exists. Shared by the database tests and the live test.
import { randomBytes } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import pg from "pg";

// Roles belong to the whole server, so another run can be creating them at the same moment.
const ROLES = ["anon", "authenticated", "amplify_admin", "amplify_admin_bypassrls bypassrls"].map(
  (role) => `do $$ begin create role ${role} nologin; exception when duplicate_object or unique_violation then null; end $$;`,
);

/**
 * With `skipPolicies` the app connects as a role that row level security does not apply to. That is the one it has
 * on Amplify, where only the filters of the queries keep businesses apart.
 * @param {{ skipPolicies?: boolean, beforeMigration?: (file: string, pool: pg.Pool) => Promise<void> }} [options]
 */
export async function createDatabase({ skipPolicies = false, beforeMigration } = {}) {
  const appRole = skipPolicies ? "amplify_admin_bypassrls" : "amplify_admin";
  const serverUrl = process.env.TEST_DATABASE_URL;
  if (!serverUrl) throw new Error("Set TEST_DATABASE_URL to a throwaway Postgres server. See docs/testing.md.");

  const name = `movabrik_test_${randomBytes(6).toString("hex")}`;
  const admin = new pg.Client({ connectionString: serverUrl });
  await admin.connect();
  for (const role of ROLES) await admin.query(role);
  await admin.query(`create database ${name} owner ${appRole}`);

  const url = new URL(serverUrl);
  url.pathname = `/${name}`;
  const platform = new pg.Client({ connectionString: url.toString() });
  await platform.connect();
  await platform.query(await readFile("src/test/database/amplify-stand-in.sql", "utf8"));
  await platform.query(`grant usage on schema auth to ${appRole}`);
  await platform.query(`grant select, insert, delete, references on auth."user" to ${appRole}`);
  await platform.end();

  // From here on every connection to this database has the rights of the app, whoever logs in.
  await admin.query(`alter database ${name} set role to ${appRole}`);
  const connectionString = url.toString();
  const pool = new pg.Pool({ connectionString, max: 10 });
  const files = (await readdir("migrations")).filter((file) => file.endsWith(".sql")).sort();
  for (const file of files) {
    await beforeMigration?.(file, pool);
    await pool.query(await readFile(`migrations/${file}`, "utf8"));
  }

  return {
    connectionString,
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
async function connectionsClosed(admin, name) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const { rowCount } = await admin.query("select 1 from pg_stat_activity where datname = $1", [name]);
    if (rowCount === 0) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

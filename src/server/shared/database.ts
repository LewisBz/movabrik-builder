import type { Result } from "@/contract";
import type { OrganizationId } from "./organization";

// The only view of Postgres that modules get. Production uses a pg pool, tests use the same pool on a local server.
export interface Queryable {
  query<Row>(text: string, values?: readonly unknown[]): Promise<readonly Row[]>;
}

export interface Database extends Queryable {
  // Runs the work in one transaction. A failed result or a throw rolls everything back,
  // so an operation that fails changes nothing.
  transact<T>(work: (tx: Queryable) => Promise<Result<T>>): Promise<Result<T>>;
}

// The same Postgres seen from three places. The queries and the policies of the tables read the scope each one sets.
// On Amplify the role of the app skips the policies, so a query without its own filter sees every business.
export interface Databases {
  // Accounts, memberships and usage limits. The rows of every business are hidden here.
  readonly platform: Database;
  // The rows of one organization and nothing else.
  forOrganization(id: OrganizationId): Database;
  // The published store at one address, to find out whose it is.
  forAddress(slug: string): Database;
}

interface PoolClient {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
  release(error?: boolean): void;
}

export interface Pool {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
  connect(): Promise<PoolClient>;
}

interface Scope {
  readonly setting: "app.organization_id" | "app.store_slug";
  readonly value: string;
}

export function createDatabases(getPool: () => Promise<Pool>): Databases {
  return {
    platform: {
      async query<Row>(text: string, values: readonly unknown[] = []) {
        const { rows } = await (await getPool()).query(text, [...values]);
        return rows as Row[];
      },
      transact: (work) => inTransaction(getPool, null, work, (result) => result.ok),
    },
    forOrganization: (id) => scoped(getPool, { setting: "app.organization_id", value: id }),
    forAddress: (slug) => scoped(getPool, { setting: "app.store_slug", value: slug }),
  };
}

// The scope lasts for one transaction, so a connection never carries it over to the next request.
function scoped(getPool: () => Promise<Pool>, scope: Scope): Database {
  return {
    query: <Row>(text: string, values?: readonly unknown[]) =>
      inTransaction(getPool, scope, (tx) => tx.query<Row>(text, values), () => true),
    transact: (work) => inTransaction(getPool, scope, work, (result) => result.ok),
  };
}

async function inTransaction<T>(
  getPool: () => Promise<Pool>,
  scope: Scope | null,
  work: (tx: Queryable) => Promise<T>,
  keep: (outcome: T) => boolean,
): Promise<T> {
  const client = await (await getPool()).connect();
  // A connection whose rollback fails is in an unknown state, so the pool drops it.
  let broken = false;
  const rollback = async () => {
    try {
      await client.query("rollback");
    } catch {
      broken = true;
    }
  };
  const tx: Queryable = {
    async query<Row>(text: string, values: readonly unknown[] = []) {
      const { rows } = await client.query(text, [...values]);
      return rows as Row[];
    },
  };
  try {
    await client.query("begin");
    if (scope) await client.query("select set_config($1, $2, true)", [scope.setting, scope.value]);
    const outcome = await work(tx);
    if (keep(outcome)) await client.query("commit");
    else await rollback();
    return outcome;
  } catch (error) {
    await rollback();
    throw error;
  } finally {
    client.release(broken);
  }
}

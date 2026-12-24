import type { Result } from "@/contract";

// The only view of Postgres that modules get. Production uses a pg pool, tests use the same pool on a local server.
export interface Queryable {
  query<Row>(text: string, values?: readonly unknown[]): Promise<readonly Row[]>;
}

export interface Database extends Queryable {
  // Runs the work in one transaction. A failed result or a throw rolls everything back,
  // so an operation that fails changes nothing.
  transact<T>(work: (tx: Queryable) => Promise<Result<T>>): Promise<Result<T>>;
}

interface PoolClient {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
  release(error?: boolean): void;
}

export interface Pool {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
  connect(): Promise<PoolClient>;
}

export function createDatabase(getPool: () => Promise<Pool>): Database {
  return {
    async query<Row>(text: string, values: readonly unknown[] = []) {
      const pool = await getPool();
      const { rows } = await pool.query(text, [...values]);
      return rows as Row[];
    },

    async transact(work) {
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
        const result = await work(tx);
        if (result.ok) await client.query("commit");
        else await rollback();
        return result;
      } catch (error) {
        await rollback();
        throw error;
      } finally {
        client.release(broken);
      }
    },
  };
}

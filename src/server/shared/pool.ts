import pg from "pg";
import { createDatabaseConnector } from "@aws-amplifygen3/db-js";
import type { Pool } from "./database";

// The free plan allows 150 connections and every running instance opens its own pool.
const MAX_CONNECTIONS = 3;

// Kept on globalThis, so a reload in development reuses the pool instead of opening another.
const holder = globalThis as typeof globalThis & { movabrikPool?: Promise<Pool> };

// Connects to the backend of this deployment, or to the local stack under `aws amplifygen3 local run`.
export function sharedPool(): Promise<Pool> {
  holder.movabrikPool ??= openPool().catch((error: unknown) => {
    holder.movabrikPool = undefined;
    throw error;
  });
  return holder.movabrikPool;
}

async function openPool(): Promise<Pool> {
  const config = await createDatabaseConnector().pgConfig();
  const pool = new pg.Pool({ ...config, max: MAX_CONNECTIONS });
  // An idle connection that drops emits an error, which would otherwise end the process.
  pool.on("error", (error) => console.error("database connection lost", { message: error.message }));
  return pool;
}

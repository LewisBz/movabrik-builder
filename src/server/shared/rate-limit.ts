import { createHash } from "node:crypto";
import type { Result } from "@/contract";
import type { Database } from "./database";
import { fail, ok } from "./result";

export interface RateLimit {
  readonly name: string;
  readonly max: number;
  readonly windowSeconds: number;
}

// The free plan's firewall has no rate limiting, so these limits protect the bill and the database.
export const RATE_LIMITS = {
  // Whatever is asked of the assistant: a whole store or one change.
  prompt: { name: "prompt", max: 30, windowSeconds: 60 * 60 },
  // Each question to a model has a price. These two are the most that a day can cost, whatever happens.
  modelBusiness: { name: "model-business", max: 20, windowSeconds: 24 * 60 * 60 },
  modelPlatform: { name: "model-platform", max: 200, windowSeconds: 24 * 60 * 60 },
  signIn: { name: "sign-in", max: 30, windowSeconds: 15 * 60 },
  signUp: { name: "sign-up", max: 20, windowSeconds: 60 * 60 },
  passwordReset: { name: "password-reset", max: 10, windowSeconds: 60 * 60 },
  newPassword: { name: "new-password", max: 20, windowSeconds: 60 * 60 },
  demo: { name: "demo", max: 20, windowSeconds: 60 * 60 },
  photo: { name: "photo", max: 60, windowSeconds: 60 * 60 },
  product: { name: "product", max: 200, windowSeconds: 60 * 60 },
  order: { name: "order", max: 20, windowSeconds: 60 * 60 },
} as const satisfies Record<string, RateLimit>;

// Counts one use before the work starts, so simultaneous requests cannot slip past the limit together.
export async function consume(db: Database, limit: RateLimit, subject: string): Promise<Result<null>> {
  const bucket = `${limit.name}:${createHash("sha256").update(subject).digest("hex")}`;
  return db.transact(async (tx) => {
    await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [bucket]);
    await tx.query("delete from rate_limit_events where bucket = $1 and created_at <= now() - make_interval(secs => $2)", [
      bucket,
      limit.windowSeconds,
    ]);
    const [usage] = await tx.query<{ used: number; retry_after: number | null }>(
      `select count(*)::int as used,
              ceil(extract(epoch from min(created_at) + make_interval(secs => $2) - now()))::int as retry_after
         from rate_limit_events where bucket = $1`,
      [bucket, limit.windowSeconds],
    );
    // Uses left behind by visitors who never came back. Rows another request holds are left for later.
    await tx.query(
      `delete from rate_limit_events where id in (
         select id from rate_limit_events where created_at < now() - interval '1 day' limit 100 for update skip locked)`,
    );
    if (usage && usage.used >= limit.max) return fail("RATE_LIMITED", Math.max(1, usage.retry_after ?? limit.windowSeconds));
    await tx.query("insert into rate_limit_events (bucket) values ($1)", [bucket]);
    return ok(null);
  });
}

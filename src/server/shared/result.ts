import type { ErrorCode, Result } from "@/contract";

export function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

export function fail(code: ErrorCode, retryAfter?: number): Result<never> {
  return { ok: false, error: retryAfter === undefined ? { code } : { code, retryAfter } };
}

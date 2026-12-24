import type { ErrorCode } from "@/contract";

// What the order form can show. Every gateway code maps to one of these, and anything unknown is UNKNOWN.
export type OrderFailure = "NETWORK" | "VALIDATION" | "NOT_FOUND" | "UNKNOWN";

export function classifyOrderFailure(code: ErrorCode): OrderFailure {
  if (code === "NETWORK") return "NETWORK";
  if (code === "VALIDATION") return "VALIDATION";
  if (code === "NOT_FOUND") return "NOT_FOUND";
  return "UNKNOWN";
}

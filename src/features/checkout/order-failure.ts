import { wasRefused } from "@/config/refused";
import type { GatewayError } from "@/contract";

// What the order form can show. Every gateway code maps to one of these, and anything unknown is UNKNOWN.
export type OrderFailure = "NETWORK" | "VALIDATION" | "NOT_FOUND" | "REFUSED" | "UNKNOWN";

export function classifyOrderFailure(error: GatewayError): OrderFailure {
  const { code } = error;
  if (wasRefused(error)) return "REFUSED";
  if (code === "NETWORK") return "NETWORK";
  if (code === "VALIDATION") return "VALIDATION";
  if (code === "NOT_FOUND") return "NOT_FOUND";
  return "UNKNOWN";
}

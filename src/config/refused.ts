import type { ErrorCode, GatewayError } from "@/contract";

// The firewall in front of the app answers for it when a text looks like an attack, for example one with a script tag.
// The app never sees that request, and the same text is refused every time, so "try again" would not help.
interface RefusedError extends GatewayError {
  readonly code: Extract<ErrorCode, "UNKNOWN">;
  readonly refused: true;
}

export const REFUSED_ERROR: RefusedError = { code: "UNKNOWN", refused: true };

export function wasRefused(error: GatewayError): boolean {
  return "refused" in error && error.refused === true;
}

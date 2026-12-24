import { ROUTES } from "@/config/routes";

const BASE = "http://internal.invalid";

// Accepts only a path inside this site. Anything else (absolute or protocol-relative URLs, backslashes,
// control characters, encoded variants of those, malformed encoding) falls back to the default route.
export function safeNextPath(raw: string | null | undefined, fallback: string = ROUTES.builder): string {
  if (typeof raw !== "string" || raw.length === 0) return fallback;

  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return fallback;
  }

  if (!decoded.startsWith("/") || decoded.startsWith("//")) return fallback;
  if (/[\\\u0000-\u001f\u007f]/.test(decoded)) return fallback;

  const url = new URL(decoded, BASE);
  if (url.origin !== BASE) return fallback;
  const path = `${url.pathname}${url.search}${url.hash}`;
  // Resolving "/.//host" leaves "//host", which a browser reads as another site. So the result is checked too.
  return new URL(path, BASE).origin === BASE ? path : fallback;
}

// Sign-in link that returns the visitor to the path they asked for, after the safety rule above.
export function signInHref(path: string): string {
  return `${ROUTES.login}?next=${encodeURIComponent(safeNextPath(path, ROUTES.builder))}`;
}

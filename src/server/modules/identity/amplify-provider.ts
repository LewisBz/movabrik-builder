import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import type { Result } from "@/contract";
import { fail, ok } from "@/server/shared/result";
import type { AuthUser, CookieJar, IdentityProvider, SessionCookie, SignedInUser } from "./provider";

// The backend names it differently on the local stack and when deployed, so only the ending is known.
const SESSION_COOKIE_SUFFIX = "amplifygen3.session_token";

export interface AmplifyProviderOptions {
  readonly backendUrl: string;
  readonly publishableKey: string;
  readonly fetch?: typeof fetch;
}

// Signs users in through the Amplify backend and keeps its session in an HTTP-only cookie of this app.
export function createAmplifyProvider(options: AmplifyProviderOptions): IdentityProvider {
  const { backendUrl, publishableKey } = options;
  const send = options.fetch ?? fetch;

  function post(path: string, body: unknown, extra?: Readonly<Record<string, string>>): Promise<Response> {
    return send(`${backendUrl}/auth${path}`, {
      method: "POST",
      headers: {
        apikey: publishableKey,
        "content-type": "application/json",
        origin: new URL(backendUrl).origin,
        ...extra,
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  }

  async function enter(path: string, body: unknown): Promise<Result<SignedInUser>> {
    const answer = await post(path, body);
    if (!answer.ok) return failureOf(answer);
    const payload: unknown = await answer.json();
    const user = readUser(payload);
    const cookie = readSessionCookie(answer.headers.getSetCookie());
    if (user === null || cookie === null) return fail("UNKNOWN");
    return ok({ user, cookie });
  }

  return {
    signUp: (input) => enter("/sign-up/email", input),
    signIn: (input) => enter("/sign-in/email", input),

    async currentUser(cookies) {
      if (sessionCookies(cookies).length === 0) return ok(null);
      const auth = createServerAuth({
        baseUrl: `${backendUrl}/auth`,
        publishableKey,
        cookies: Object.fromEntries(sessionCookies(cookies).map(({ name, value }) => [name, value])),
        fetch: send,
      });
      const { data, error } = await auth.getUser();
      if (error) return fail("UNKNOWN");
      if (!data.user?.email) return ok(null);
      return ok({ id: data.user.id, email: data.user.email });
    },

    async signOut(cookies) {
      const current = sessionCookies(cookies);
      if (current.length > 0) {
        const header = current.map(({ name, value }) => `${name}=${encodeURIComponent(value)}`).join("; ");
        const answer = await post("/sign-out", {}, { cookie: header });
        // An expired session is already signed out.
        if (!answer.ok && answer.status !== 401) return failureOf(answer);
      }
      for (const { name } of current) {
        cookies.set(name, "", { httpOnly: true, secure: name.startsWith("__"), sameSite: "lax", path: "/", maxAge: 0 });
      }
      return ok(null);
    },

    async requestPasswordReset({ language, ...input }) {
      const answer = await post("/request-password-reset", input, { "x-amplifygen3-locale": language });
      return answer.ok ? ok(null) : failureOf(answer);
    },

    async resetPassword(input) {
      const answer = await post("/reset-password", input);
      return answer.ok ? ok(null) : failureOf(answer);
    },
  };
}

function sessionCookies(cookies: CookieJar) {
  return cookies.getAll().filter(({ name, value }) => name.endsWith(SESSION_COOKIE_SUFFIX) && value !== "");
}

function readUser(payload: unknown): AuthUser | null {
  if (typeof payload !== "object" || payload === null || !("user" in payload)) return null;
  const user = payload.user;
  if (typeof user !== "object" || user === null || !("id" in user) || !("email" in user)) return null;
  if (typeof user.id !== "string" || typeof user.email !== "string") return null;
  return { id: user.id, email: user.email };
}

// A deployed backend first clears old variants of the cookie, each with an empty value, so the one with a value counts.
export function readSessionCookie(lines: readonly string[]): SessionCookie | null {
  for (const line of lines) {
    const [pair = "", ...attributes] = line.split(";");
    const split = pair.indexOf("=");
    const name = pair.slice(0, split).trim();
    const value = pair.slice(split + 1);
    if (split < 0 || !name.endsWith(SESSION_COOKIE_SUFFIX) || value === "") continue;
    const maxAge = Number(
      attributes
        .map((attribute) => attribute.trim().toLowerCase())
        .find((attribute) => attribute.startsWith("max-age="))
        ?.slice("max-age=".length),
    );
    return {
      name,
      // It arrives percent-encoded and Next.js encodes it again when it writes the cookie.
      value: decodeURIComponent(value),
      options: {
        httpOnly: true,
        secure: name.startsWith("__"),
        sameSite: "lax",
        path: "/",
        ...(Number.isFinite(maxAge) ? { maxAge } : {}),
      },
    };
  }
  return null;
}

async function failureOf(answer: Response): Promise<Result<never>> {
  if (answer.status === 429) {
    const seconds = Number(answer.headers.get("retry-after"));
    return fail("RATE_LIMITED", Number.isFinite(seconds) && seconds > 0 ? seconds : undefined);
  }
  const body: unknown = await answer.json().catch(() => null);
  const code = typeof body === "object" && body !== null && "code" in body ? String(body.code) : "";
  if (code.startsWith("USER_ALREADY_EXISTS")) return fail("CONFLICT");
  if (code === "INVALID_EMAIL_OR_PASSWORD") return fail("UNAUTHENTICATED");
  if (code === "INVALID_TOKEN" || code === "TOKEN_EXPIRED") return fail("NOT_FOUND");
  if (answer.status === 400 || answer.status === 422) return fail("VALIDATION");
  console.error("sign-in service refused a request", { status: answer.status, code });
  return fail("UNKNOWN");
}

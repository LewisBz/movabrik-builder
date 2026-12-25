import { randomUUID } from "node:crypto";
import type { CookieJar, CookieOptions, IdentityProvider, SignedInUser } from "@/server/modules/identity";
import type { Queryable } from "@/server/shared/database";
import { fail, ok } from "@/server/shared/result";

const COOKIE = "test.session";
const OPTIONS: CookieOptions = { httpOnly: true, secure: false, sameSite: "lax", path: "/" };

export function createCookieJar(): CookieJar {
  const values = new Map<string, string>();
  return {
    getAll: () => [...values].map(([name, value]) => ({ name, value })),
    set: (name, value, options) => {
      if (options.maxAge === 0) values.delete(name);
      else values.set(name, value);
    },
  };
}

// Stands in for the Amplify sign-in service: accounts in memory, and the user row the stores refer to.
export function createMemoryIdentity(db: Queryable): IdentityProvider {
  const accounts = new Map<string, { readonly id: string; readonly password: string }>();
  const sessions = new Map<string, { readonly id: string; readonly email: string }>();

  function enter(id: string, email: string): SignedInUser {
    const token = randomUUID();
    sessions.set(token, { id, email });
    return { user: { id, email }, cookie: { name: COOKIE, value: token, options: OPTIONS } };
  }

  const tokenOf = (cookies: CookieJar) => cookies.getAll().find(({ name }) => name === COOKIE)?.value ?? "";

  return {
    async signUp({ email, password }) {
      if (accounts.has(email)) return fail("CONFLICT");
      const id = randomUUID();
      await db.query('insert into auth."user" (id) values ($1)', [id]);
      accounts.set(email, { id, password });
      return ok(enter(id, email));
    },
    async signIn({ email, password }) {
      const account = accounts.get(email);
      return account?.password === password ? ok(enter(account.id, email)) : fail("UNAUTHENTICATED");
    },
    currentUser: async (cookies) => ok(sessions.get(tokenOf(cookies)) ?? null),
    async signOut(cookies) {
      sessions.delete(tokenOf(cookies));
      cookies.set(COOKIE, "", { ...OPTIONS, maxAge: 0 });
      return ok(null);
    },
    requestPasswordReset: async () => ok(null),
    // It sends no email, so no token exists.
    resetPassword: async () => fail("NOT_FOUND"),
  };
}

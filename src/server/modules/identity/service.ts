import { randomBytes, randomUUID } from "node:crypto";
import {
  CredentialsSchema,
  PasswordResetSchema,
  SignUpSchema,
  type Credentials,
  type Result,
  type Session,
  type SignUpInput,
} from "@/contract";
import { fail, ok } from "@/server/shared/result";
import type { AuthUser, CookieJar, IdentityProvider, SignedInUser } from "./provider";

// A demo visitor gets an ordinary account at an address nobody can own, so there is one kind of session.
// ".invalid" is reserved and never resolves (RFC 2606).
const DEMO_DOMAIN = "demo.movabrik.invalid";

export interface Identity {
  getSession(): Promise<Result<Session | null>>;
  // The signed-in user's id, or UNAUTHENTICATED.
  requireUserId(): Promise<Result<string>>;
  signUp(input: SignUpInput): Promise<Result<Session>>;
  signIn(input: Credentials): Promise<Result<Session>>;
  signOut(): Promise<Result<null>>;
  requestPasswordReset(input: { readonly email: string }): Promise<Result<null>>;
  // Creates the demo account without signing in, so the caller can prepare its store first.
  createDemoUser(): Promise<Result<DemoUser>>;
}

export interface DemoUser {
  readonly session: Session;
  readonly establish: () => void;
}

export interface IdentityOptions {
  readonly provider: IdentityProvider;
  readonly cookies: CookieJar;
  // The page of this site where a password reset link ends.
  readonly passwordResetUrl: string;
}

export function createIdentity({ provider, cookies, passwordResetUrl }: IdentityOptions): Identity {
  function establish(entered: SignedInUser): void {
    cookies.set(entered.cookie.name, entered.cookie.value, entered.cookie.options);
  }

  async function getSession(): Promise<Result<Session | null>> {
    const current = await provider.currentUser(cookies);
    if (!current.ok) return current;
    return ok(current.data === null ? null : toSession(current.data));
  }

  return {
    getSession,

    async requireUserId() {
      const session = await getSession();
      if (!session.ok) return session;
      return session.data === null ? fail("UNAUTHENTICATED") : ok(session.data.userId);
    },

    async signUp(input) {
      const parsed = SignUpSchema.safeParse(input);
      if (!parsed.success || isDemoEmail(parsed.data.email)) return fail("VALIDATION");
      const entered = await provider.signUp({ ...parsed.data, name: nameFrom(parsed.data.email) });
      if (!entered.ok) return entered;
      establish(entered.data);
      return ok(toSession(entered.data.user));
    },

    async signIn(input) {
      const parsed = CredentialsSchema.safeParse(input);
      if (!parsed.success) return fail("VALIDATION");
      const entered = await provider.signIn(parsed.data);
      if (!entered.ok) return entered;
      establish(entered.data);
      return ok(toSession(entered.data.user));
    },

    signOut: () => provider.signOut(cookies),

    async requestPasswordReset(input) {
      const parsed = PasswordResetSchema.safeParse(input);
      if (!parsed.success) return fail("VALIDATION");
      return provider.requestPasswordReset({ email: parsed.data.email, redirectTo: passwordResetUrl });
    },

    async createDemoUser() {
      const entered = await provider.signUp({
        email: `${randomUUID()}@${DEMO_DOMAIN}`,
        password: randomBytes(32).toString("base64url"),
        name: "Demo",
      });
      if (!entered.ok) return entered;
      return ok({ session: toSession(entered.data.user), establish: () => establish(entered.data) });
    },
  };
}

function isDemoEmail(email: string): boolean {
  return email.toLowerCase().endsWith(`@${DEMO_DOMAIN}`);
}

function toSession(user: AuthUser): Session {
  const isDemo = isDemoEmail(user.email);
  return { userId: user.id, email: isDemo ? null : user.email, isDemo };
}

function nameFrom(email: string): string {
  return email.slice(0, email.indexOf("@"));
}

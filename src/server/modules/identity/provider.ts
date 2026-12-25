import type { Language, Result } from "@/contract";

export interface AuthUser {
  readonly id: string;
  readonly email: string;
}

export interface CookieOptions {
  readonly httpOnly: boolean;
  readonly secure: boolean;
  readonly sameSite: "lax";
  readonly path: string;
  readonly maxAge?: number;
}

export interface SessionCookie {
  readonly name: string;
  readonly value: string;
  readonly options: CookieOptions;
}

// The cookies of the current request. Next.js provides them in the app, a map does in tests.
export interface CookieJar {
  getAll(): readonly { readonly name: string; readonly value: string }[];
  set(name: string, value: string, options: CookieOptions): void;
}

export interface SignedInUser {
  readonly user: AuthUser;
  readonly cookie: SessionCookie;
}

// What identity needs from a sign-in service. Amplify is the only real one, and tests use one in memory.
export interface IdentityProvider {
  signUp(input: { readonly email: string; readonly password: string; readonly name: string }): Promise<Result<SignedInUser>>;
  signIn(input: { readonly email: string; readonly password: string }): Promise<Result<SignedInUser>>;
  // The user of the request, or null when it carries no live session.
  currentUser(cookies: CookieJar): Promise<Result<AuthUser | null>>;
  signOut(cookies: CookieJar): Promise<Result<null>>;
  requestPasswordReset(input: { readonly email: string; readonly redirectTo: string; readonly language: Language }): Promise<Result<null>>;
  // A token that no longer works, or never did, is NOT_FOUND.
  resetPassword(input: { readonly token: string; readonly newPassword: string }): Promise<Result<null>>;
}

import type { GatewayError, Result, Session } from "@/contract";

export type SessionState =
  | { readonly status: "loading" }
  // "by-user": the visitor chose to sign out, so the guard sends them to the start page, not to sign-in.
  | { readonly status: "signed-out"; readonly ended?: "by-user" }
  | { readonly status: "demo"; readonly session: Session }
  | { readonly status: "user"; readonly session: Session }
  | { readonly status: "error"; readonly error: GatewayError };

export type SignedInState = Extract<SessionState, { status: "demo" | "user" }>;

export function sessionStateFrom(result: Result<Session | null>): SessionState {
  if (!result.ok) return { status: "error", error: result.error };
  if (result.data === null) return { status: "signed-out" };
  return { status: result.data.isDemo ? "demo" : "user", session: result.data };
}

export function isSignedIn(state: SessionState): state is SignedInState {
  return state.status === "demo" || state.status === "user";
}

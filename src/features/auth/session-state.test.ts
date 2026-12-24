import { describe, expect, it } from "vitest";
import type { Session } from "@/contract";
import { isSignedIn, sessionStateFrom } from "./session-state";

const user: Session = { userId: "user-1", email: "ana@example.com", isDemo: false };
const demo: Session = { userId: "demo-1", email: null, isDemo: true };

describe("sessionStateFrom", () => {
  it("reports a signed-out visitor when there is no session", () => {
    expect(sessionStateFrom({ ok: true, data: null })).toEqual({ status: "signed-out" });
  });

  it("tells a demo session from a user session", () => {
    expect(sessionStateFrom({ ok: true, data: demo })).toEqual({ status: "demo", session: demo });
    expect(sessionStateFrom({ ok: true, data: user })).toEqual({ status: "user", session: user });
  });

  it("keeps the error when the session cannot be read", () => {
    expect(sessionStateFrom({ ok: false, error: { code: "NETWORK" } })).toEqual({
      status: "error",
      error: { code: "NETWORK" },
    });
  });
});

describe("isSignedIn", () => {
  it("is true only for demo and user sessions", () => {
    expect(isSignedIn({ status: "loading" })).toBe(false);
    expect(isSignedIn({ status: "signed-out" })).toBe(false);
    expect(isSignedIn({ status: "error", error: { code: "UNKNOWN" } })).toBe(false);
    expect(isSignedIn({ status: "demo", session: demo })).toBe(true);
    expect(isSignedIn({ status: "user", session: user })).toBe(true);
  });
});

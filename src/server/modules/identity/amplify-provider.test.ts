import { describe, expect, it, vi } from "vitest";
import { createCookieJar } from "@/test/database/memory-identity";
import { createAmplifyProvider, readSessionCookie } from "./amplify-provider";

const DEPLOYED = "__Host-amplifygen3.session_token";

function provider(answer: Response) {
  const send = vi.fn<typeof fetch>().mockResolvedValue(answer);
  return { send, provider: createAmplifyProvider({ backendUrl: "https://backend.example", publishableKey: "key", fetch: send }) };
}

describe("session cookie", () => {
  it("skips the cleared variants and decodes the one with a value", () => {
    const cookie = readSessionCookie([
      "amplifygen3.session_token=; Max-Age=0; Path=/",
      `${DEPLOYED}=abc%2Bdef%3D; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=Lax`,
    ]);
    expect(cookie).toEqual({
      name: DEPLOYED,
      value: "abc+def=",
      options: { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 604800 },
    });
  });

  it("is null when the answer carries none", () => {
    expect(readSessionCookie(["other=1; Path=/"])).toBeNull();
  });
});

describe("Amplify sign-in", () => {
  it("returns the user and the cookie", async () => {
    const { provider: amplify, send } = provider(
      Response.json({ user: { id: "u1", email: "ana@example.test" } }, { headers: { "set-cookie": `${DEPLOYED}=abc; Path=/` } }),
    );
    const result = await amplify.signIn({ email: "ana@example.test", password: "secret-password" });
    expect(result).toMatchObject({ ok: true, data: { user: { id: "u1" }, cookie: { name: DEPLOYED, value: "abc" } } });
    const [url, init] = send.mock.calls[0]!;
    expect(url).toBe("https://backend.example/auth/sign-in/email");
    expect(init?.headers).toMatchObject({ apikey: "key", origin: "https://backend.example" });
  });

  it.each([
    [401, "INVALID_EMAIL_OR_PASSWORD", "UNAUTHENTICATED"],
    [422, "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", "CONFLICT"],
    [400, "PASSWORD_TOO_SHORT", "VALIDATION"],
  ])("maps %i %s to %s", async (status, code, expected) => {
    const { provider: amplify } = provider(Response.json({ code }, { status }));
    expect(await amplify.signUp({ email: "a@example.test", password: "x", name: "a" })).toEqual({ ok: false, error: { code: expected } });
  });

  it("asks for the reset email in the language of the page", async () => {
    const { provider: amplify, send } = provider(Response.json({ status: true }));
    const redirectTo = "https://site.example/es/reset-password";
    expect(await amplify.requestPasswordReset({ email: "a@example.test", language: "es", redirectTo })).toEqual({ ok: true, data: null });
    const [url, init] = send.mock.calls[0]!;
    expect(url).toBe("https://backend.example/auth/request-password-reset");
    expect(init?.headers).toMatchObject({ "x-amplifygen3-locale": "es" });
    expect(JSON.parse(String(init?.body))).toEqual({ email: "a@example.test", redirectTo });
  });

  it("sets a new password, and says when the link no longer works", async () => {
    const input = { token: "t", newPassword: "secret-password" };
    const { provider: amplify, send } = provider(Response.json({ status: true }));
    expect(await amplify.resetPassword(input)).toEqual({ ok: true, data: null });
    expect(send.mock.calls[0]![0]).toBe("https://backend.example/auth/reset-password");
    const { provider: refusing } = provider(Response.json({ code: "INVALID_TOKEN" }, { status: 400 }));
    expect(await refusing.resetPassword(input)).toEqual({ ok: false, error: { code: "NOT_FOUND" } });
  });

  it("passes on how long to wait after too many attempts", async () => {
    const { provider: amplify } = provider(Response.json({}, { status: 429, headers: { "retry-after": "30" } }));
    expect(await amplify.signIn({ email: "a@example.test", password: "x" })).toEqual({
      ok: false,
      error: { code: "RATE_LIMITED", retryAfter: 30 },
    });
  });

  it("asks the backend nothing when the request has no session cookie", async () => {
    const { provider: amplify, send } = provider(Response.json({}));
    expect(await amplify.currentUser(createCookieJar())).toEqual({ ok: true, data: null });
    expect(await amplify.signOut(createCookieJar())).toEqual({ ok: true, data: null });
    expect(send).not.toHaveBeenCalled();
  });

  it("clears the cookie on sign-out", async () => {
    const { provider: amplify, send } = provider(Response.json({ success: true }));
    const cookies = createCookieJar();
    cookies.set(DEPLOYED, "a+b", { httpOnly: true, secure: true, sameSite: "lax", path: "/" });
    await amplify.signOut(cookies);
    expect(send.mock.calls[0]?.[1]?.headers).toMatchObject({ cookie: `${DEPLOYED}=a%2Bb` });
    expect(cookies.getAll()).toEqual([]);
  });
});

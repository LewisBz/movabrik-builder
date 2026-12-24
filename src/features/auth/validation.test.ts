import { describe, expect, it } from "vitest";
import { validateEmailOnly, validateSignIn, validateSignUp, validateStoreName } from "./validation";

describe("sign-in validation", () => {
  it("accepts a valid email and a password", () => {
    const result = validateSignIn({ email: "  Ana@Example.com ", password: "x" });
    expect(result).toEqual({ ok: true, data: { email: "ana@example.com", password: "x" } });
  });

  it("names each field that is wrong, in plain words", () => {
    const result = validateSignIn({ email: "not-an-email", password: "" });
    expect(result).toEqual({
      ok: false,
      errors: {
        email: "Enter an email address, for example name@example.com.",
        password: "Enter your password.",
      },
    });
  });
});

describe("sign-up validation", () => {
  it("requires at least 8 password characters", () => {
    const result = validateSignUp({ email: "ana@example.com", password: "short" });
    expect(result).toEqual({ ok: false, errors: { password: "Use at least 8 characters." } });
  });

  it("refuses passwords longer than 72 characters", () => {
    const result = validateSignUp({ email: "ana@example.com", password: "a".repeat(73) });
    expect(result).toEqual({ ok: false, errors: { password: "Use 72 characters or fewer." } });
  });

  it("accepts a valid pair", () => {
    expect(validateSignUp({ email: "ana@example.com", password: "12345678" }).ok).toBe(true);
  });
});

describe("reset and store name validation", () => {
  it("checks the reset email format without saying whether an account exists", () => {
    expect(validateEmailOnly("ana@example.com")).toEqual({ ok: true, email: "ana@example.com" });
    expect(validateEmailOnly("ana")).toMatchObject({ ok: false });
  });

  it("trims the store name and enforces its length", () => {
    expect(validateStoreName("  Casa Luna  ")).toEqual({ ok: true, name: "Casa Luna" });
    expect(validateStoreName("A")).toEqual({ ok: false, message: "Use at least 2 characters." });
    expect(validateStoreName("x".repeat(61))).toEqual({ ok: false, message: "Use 60 characters or fewer." });
  });
});

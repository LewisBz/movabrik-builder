import { describe, expect, it } from "vitest";
import { CredentialsSchema, PasswordResetSchema, SignUpSchema } from "@/contract";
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

describe("the light checks and the contract", () => {
  const emails = [
    "ana@example.com", "  Ana@Example.COM ", "ana.maria+tienda@correo.com.co", "o'neil@example.com", "a@b.co", "", " ", "ana", "ana@", "@example.com",
    "ana@example", "ana@@example.com", "ana..maria@example.com", ".ana@example.com", "ana.@example.com", "ana maria@example.com", "ana@-example.com",
    "ana@exam_ple.com", "ñandú@example.com", `${"a".repeat(242)}@example.com`, `${"a".repeat(243)}@example.com`,
  ];
  const passwords = ["", " ", "x", "1234567", "12345678", "a".repeat(72), "a".repeat(73)];

  it("accept and refuse the same values, and give the same data", () => {
    for (const email of emails) {
      const reset = PasswordResetSchema.safeParse({ email });
      const mine = validateEmailOnly(email);
      expect([email, mine.ok ? mine.email : null]).toEqual([email, reset.success ? reset.data.email : null]);
      for (const password of passwords) {
        for (const [schema, validate] of [[CredentialsSchema, validateSignIn], [SignUpSchema, validateSignUp]] as const) {
          const parsed = schema.safeParse({ email, password });
          const checked = validate({ email, password });
          expect([email, password, checked.ok ? checked.data : null]).toEqual([email, password, parsed.success ? parsed.data : null]);
        }
      }
    }
  });

  it("speak the language of the page", () => {
    expect(validateSignIn({ email: "ana", password: "" }, "es")).toEqual({
      ok: false,
      errors: { email: "Escribe un correo, por ejemplo nombre@ejemplo.com.", password: "Escribe tu contraseña." },
    });
    expect(validateSignUp({ email: "ana@example.com", password: "corta" }, "es")).toEqual({ ok: false, errors: { password: "Usa al menos 8 caracteres." } });
  });
});

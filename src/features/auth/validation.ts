import { EMAIL_PATTERN } from "@/config/patterns";
import type { Credentials, SignUpInput } from "@/contract";
import { LIMITS } from "@/contract/limits";
import type { Language } from "@/i18n/language";
import { VALIDATION_COPY } from "./validation-copy";

// The same rules as the schemas of the contract, which the gateway applies again. They are written out here so that
// the sign-in pages do not load a validation library for two fields; validation.test.ts compares both.

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export type SignInFields = "email" | "password";
export type SignUpFields = "email" | "password";

type Checked<T, K extends string> = { ok: true; data: T } | { ok: false; errors: FieldErrors<K> };

// The address as the contract stores it, or null when it is not one.
function readEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  const fits = email.length >= LIMITS.email.min && email.length <= LIMITS.email.max;
  return fits && EMAIL_PATTERN.test(email) ? email : null;
}

function check(input: { email: string; password: string }, passwordProblem: string | undefined, language: Language) {
  const email = readEmail(input.email);
  if (email !== null && passwordProblem === undefined) return { ok: true as const, data: { email, password: input.password } };
  return {
    ok: false as const,
    errors: {
      ...(email === null ? { email: VALIDATION_COPY[language].email } : {}),
      ...(passwordProblem === undefined ? {} : { password: passwordProblem }),
    },
  };
}

export function validateSignIn(input: { email: string; password: string }, language: Language = "en"): Checked<Credentials, SignInFields> {
  const { length } = input.password;
  return check(input, length < 1 || length > LIMITS.password.max ? VALIDATION_COPY[language].password : undefined, language);
}

export function validateSignUp(input: { email: string; password: string }, language: Language = "en"): Checked<SignUpInput, SignUpFields> {
  return check(input, lengthProblem(input.password, LIMITS.password, language), language);
}

export function validateEmailOnly(raw: string, language: Language = "en"): { ok: true; email: string } | { ok: false; message: string } {
  const email = readEmail(raw);
  return email === null ? { ok: false, message: VALIDATION_COPY[language].email } : { ok: true, email };
}

export function validateNewPassword(password: string, language: Language = "en"): string | undefined {
  return lengthProblem(password, LIMITS.password, language);
}

export function validateStoreName(raw: string, language: Language = "en"): { ok: true; name: string } | { ok: false; message: string } {
  const name = raw.trim();
  const message = lengthProblem(name, LIMITS.storeName, language);
  return message === undefined ? { ok: true, name } : { ok: false, message };
}

function lengthProblem(text: string, range: { readonly min: number; readonly max: number }, language: Language): string | undefined {
  if (text.length < range.min) return VALIDATION_COPY[language].atLeast(range.min);
  if (text.length > range.max) return VALIDATION_COPY[language].atMost(range.max);
  return undefined;
}

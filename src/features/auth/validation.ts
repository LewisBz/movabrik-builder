import { CredentialsSchema, SignUpSchema, PasswordResetSchema, LIMITS, type Credentials, type SignUpInput } from "@/contract";
import { z } from "zod";

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export type SignInFields = "email" | "password";
export type SignUpFields = "email" | "password";

const EMAIL_MESSAGE = "Enter an email address, for example name@example.com.";

// Each field keeps the first problem it has, in plain words.
function collect<K extends string>(error: z.ZodError, messages: (path: string, code: string) => string | undefined): FieldErrors<K> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "");
    if (out[field] !== undefined) continue;
    const message = messages(field, issue.code);
    if (message !== undefined) out[field] = message;
  }
  return out as FieldErrors<K>;
}

export function validateSignIn(input: { email: string; password: string }): { ok: true; data: Credentials } | { ok: false; errors: FieldErrors<SignInFields> } {
  const parsed = CredentialsSchema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  return {
    ok: false,
    errors: collect<SignInFields>(parsed.error, (field) => {
      if (field === "email") return EMAIL_MESSAGE;
      if (field === "password") return "Enter your password.";
      return undefined;
    }),
  };
}

export function validateSignUp(input: { email: string; password: string }): { ok: true; data: SignUpInput } | { ok: false; errors: FieldErrors<SignUpFields> } {
  const parsed = SignUpSchema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  return {
    ok: false,
    errors: collect<SignUpFields>(parsed.error, (field, code) => {
      if (field === "email") return EMAIL_MESSAGE;
      if (field === "password") {
        if (code === "too_big") return `Use ${LIMITS.password.max} characters or fewer.`;
        return `Use at least ${LIMITS.password.min} characters.`;
      }
      return undefined;
    }),
  };
}

export function validateEmailOnly(email: string): { ok: true; email: string } | { ok: false; message: string } {
  const parsed = PasswordResetSchema.safeParse({ email });
  if (parsed.success) return { ok: true, email: parsed.data.email };
  return { ok: false, message: EMAIL_MESSAGE };
}

export function validateStoreName(name: string): { ok: true; name: string } | { ok: false; message: string } {
  const trimmed = name.trim();
  if (trimmed.length < LIMITS.storeName.min) return { ok: false, message: `Use at least ${LIMITS.storeName.min} characters.` };
  if (trimmed.length > LIMITS.storeName.max) return { ok: false, message: `Use ${LIMITS.storeName.max} characters or fewer.` };
  return { ok: true, name: trimmed };
}

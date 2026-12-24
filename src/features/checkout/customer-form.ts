import type { Customer } from "@/contract";
import { LIMITS } from "@/contract/limits";

export const CUSTOMER_FIELDS = ["name", "phone", "address", "city", "notes"] as const;
export type CustomerField = (typeof CUSTOMER_FIELDS)[number];
export type CustomerDraft = Record<CustomerField, string>;

// Codes only: the page turns each one into a sentence in the store's language.
export type FieldError = "required" | "tooShort" | "tooLong" | "phoneCharacters";

export type CustomerValidation =
  | { readonly ok: true; readonly value: Customer }
  | { readonly ok: false; readonly errors: Partial<Record<CustomerField, FieldError>>; readonly first: CustomerField };

// Digits, spaces, brackets, dashes and at most one leading plus sign.
const PHONE_CHARACTERS = /^\+?[\d\s().-]+$/;

const LENGTH_LIMITS = {
  name: LIMITS.customerName,
  phone: LIMITS.customerPhone,
  address: LIMITS.address,
  city: LIMITS.city,
} as const;

export function emptyCustomerDraft(): CustomerDraft {
  return { name: "", phone: "", address: "", city: "", notes: "" };
}

function fieldError(field: CustomerField, text: string): FieldError | null {
  if (field === "notes") return text.length > LIMITS.notes.max ? "tooLong" : null;
  if (text === "") return "required";
  if (field === "phone" && !PHONE_CHARACTERS.test(text)) return "phoneCharacters";
  const range = LENGTH_LIMITS[field];
  if (text.length < range.min) return "tooShort";
  if (text.length > range.max) return "tooLong";
  return null;
}

// Same limits as the contract's customer schema, checked field by field so each one can say what is wrong. The
// gateway checks the order again, so this page does not load the schemas.
export function validateCustomer(draft: CustomerDraft): CustomerValidation {
  const errors: Partial<Record<CustomerField, FieldError>> = {};
  const values = {} as Record<CustomerField, string>;
  for (const field of CUSTOMER_FIELDS) {
    const text = draft[field].trim();
    values[field] = text;
    const error = fieldError(field, text);
    if (error !== null) errors[field] = error;
  }
  const first = CUSTOMER_FIELDS.find((field) => errors[field] !== undefined);
  if (first !== undefined) return { ok: false, errors, first };
  return { ok: true, value: values };
}

// The length rules of one field, from the contract. Notes may be empty.
export function limitsOf(field: CustomerField): { readonly min: number; readonly max: number } {
  if (field === "notes") return { min: LIMITS.notes.min, max: LIMITS.notes.max };
  return LENGTH_LIMITS[field];
}

import { describe, expect, it } from "vitest";
import { CustomerSchema } from "@/contract";
import { CUSTOMER_FIELDS, emptyCustomerDraft, validateCustomer, type CustomerDraft } from "./customer-form";

const valid: CustomerDraft = {
  name: "  María Pérez ",
  phone: "300 123 4567",
  address: "Calle 10 # 5-20",
  city: "Medellín",
  notes: " Tocar el timbre ",
};

describe("customer form rules", () => {
  it("returns the trimmed customer with exactly the five customer fields", () => {
    const result = validateCustomer(valid);
    expect(result).toEqual({
      ok: true,
      value: { name: "María Pérez", phone: "300 123 4567", address: "Calle 10 # 5-20", city: "Medellín", notes: "Tocar el timbre" },
    });
    if (result.ok) expect(Object.keys(result.value).sort()).toEqual([...CUSTOMER_FIELDS].sort());
  });

  it("agrees with the contract at every limit", () => {
    const lengths = [0, 1, 2, 4, 5, 6, 20, 21, 80, 81, 160, 161, 300, 301];
    for (const field of CUSTOMER_FIELDS) {
      for (const length of lengths) {
        const draft = { ...valid, [field]: ` ${"7".repeat(length)} ` };
        const result = validateCustomer(draft);
        const parsed = CustomerSchema.safeParse(draft);
        expect([field, length, result.ok ? result.value : null]).toEqual([field, length, parsed.success ? parsed.data : null]);
      }
    }
  });

  it("reports a required field that is empty", () => {
    const result = validateCustomer({ ...valid, name: "   " });
    expect(result).toEqual({ ok: false, errors: { name: "required" }, first: "name" });
  });

  it("reports too short and too long values by field", () => {
    expect(validateCustomer({ ...valid, name: "A" })).toMatchObject({ ok: false, errors: { name: "tooShort" } });
    expect(validateCustomer({ ...valid, address: "1234" })).toMatchObject({ ok: false, errors: { address: "tooShort" } });
    expect(validateCustomer({ ...valid, name: "x".repeat(81) })).toMatchObject({ ok: false, errors: { name: "tooLong" } });
    expect(validateCustomer({ ...valid, notes: "x".repeat(301) })).toMatchObject({ ok: false, errors: { notes: "tooLong" } });
  });

  it("accepts notes that are empty, and up to 300 characters", () => {
    expect(validateCustomer({ ...valid, notes: "" }).ok).toBe(true);
    expect(validateCustomer({ ...valid, notes: "x".repeat(300) }).ok).toBe(true);
  });

  it("accepts a phone with spaces, dashes, brackets or a plus sign, and rejects letters", () => {
    expect(validateCustomer({ ...valid, phone: "+57 (300) 123-4567" }).ok).toBe(true);
    expect(validateCustomer({ ...valid, phone: "300-abc-4567" })).toMatchObject({ ok: false, errors: { phone: "phoneCharacters" } });
    expect(validateCustomer({ ...valid, phone: "12345" })).toMatchObject({ ok: false, errors: { phone: "tooShort" } });
  });

  it("lists every wrong field and names the first one in form order", () => {
    const result = validateCustomer({ ...valid, city: "", phone: "", name: "" });
    expect(result).toEqual({
      ok: false,
      errors: { name: "required", phone: "required", city: "required" },
      first: "name",
    });
  });

  it("names the first wrong field even when only a later one is wrong", () => {
    expect(validateCustomer({ ...valid, city: "" })).toMatchObject({ first: "city" });
  });

  it("starts empty", () => {
    expect(emptyCustomerDraft()).toEqual({ name: "", phone: "", address: "", city: "", notes: "" });
  });
});

import { describe, expect, it } from "vitest";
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

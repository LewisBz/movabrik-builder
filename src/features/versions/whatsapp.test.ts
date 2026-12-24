import { describe, expect, it } from "vitest";
import { normaliseWhatsapp, splitWhatsapp, WHATSAPP_COUNTRIES } from "./whatsapp";

describe("WHATSAPP_COUNTRIES", () => {
  it("offers the five markets and a free international entry", () => {
    expect(WHATSAPP_COUNTRIES.map((country) => country.code)).toEqual(["CO", "MX", "PE", "CL", "US", "OTHER"]);
  });
});

describe("normaliseWhatsapp", () => {
  it("accepts an empty field as no number", () => {
    expect(normaliseWhatsapp("CO", "   ")).toEqual({ ok: true, value: null });
  });

  it("joins the country code and the national number, digits only", () => {
    expect(normaliseWhatsapp("CO", "300 123 4567")).toEqual({ ok: true, value: "573001234567" });
    expect(normaliseWhatsapp("MX", "(55) 1234-5678")).toEqual({ ok: true, value: "525512345678" });
    expect(normaliseWhatsapp("US", "415-555-0100")).toEqual({ ok: true, value: "14155550100" });
    expect(normaliseWhatsapp("PE", "912 345 678")).toEqual({ ok: true, value: "51912345678" });
    expect(normaliseWhatsapp("CL", "9 1234 5678")).toEqual({ ok: true, value: "56912345678" });
  });

  it("accepts the full number with its country code when it is typed with the code", () => {
    expect(normaliseWhatsapp("CO", "+57 300 123 4567")).toEqual({ ok: true, value: "573001234567" });
  });

  it("rejects a national number of the wrong length, in words", () => {
    const result = normaliseWhatsapp("CO", "300 123");
    expect(result).toEqual({ ok: false, message: "Enter the 10-digit number without the country code." });
  });

  it("rejects letters", () => {
    expect(normaliseWhatsapp("US", "call me")).toEqual({ ok: false, message: "Use digits only, for example 415 555 0100." });
  });

  it("takes any country for free international entry, with or without the plus", () => {
    expect(normaliseWhatsapp("OTHER", "+44 7700 900123")).toEqual({ ok: true, value: "447700900123" });
    expect(normaliseWhatsapp("OTHER", "447700900123")).toEqual({ ok: true, value: "447700900123" });
  });

  it("rejects an international number that is too short or starts with zero", () => {
    expect(normaliseWhatsapp("OTHER", "+123")).toMatchObject({ ok: false });
    expect(normaliseWhatsapp("OTHER", "0123456789")).toMatchObject({ ok: false });
  });
});

describe("splitWhatsapp", () => {
  it("picks the market and the national part of a saved number", () => {
    expect(splitWhatsapp("573001234567")).toEqual({ code: "CO", national: "3001234567" });
    expect(splitWhatsapp("14155550100")).toEqual({ code: "US", national: "4155550100" });
  });

  it("keeps any other number whole under free international entry", () => {
    expect(splitWhatsapp("447700900123")).toEqual({ code: "OTHER", national: "447700900123" });
  });

  it("starts empty when there is no number", () => {
    expect(splitWhatsapp(null)).toEqual({ code: "CO", national: "" });
  });
});

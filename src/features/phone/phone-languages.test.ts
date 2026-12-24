import { describe, expect, it } from "vitest";
import { customerPhone } from "./customer-phone";
import { normaliseWhatsapp } from "./whatsapp";

describe("phone messages in Spanish", () => {
  it("say what to type in the language of the app", () => {
    expect(customerPhone("", "COP", "es")).toMatchObject({ message: "Este pedido no tiene número de teléfono." });
    expect(customerPhone("300 12", "COP", "es")).toMatchObject({
      message: "Escribe el número de 10 dígitos, o empieza con + y el código del país, por ejemplo 300 123 4567.",
    });
    expect(normaliseWhatsapp("CO", "abc", "es")).toEqual({ ok: false, message: "Usa solo números, por ejemplo 300 123 4567." });
  });

  it("read the same numbers in both languages", () => {
    for (const language of ["en", "es"] as const) {
      expect(customerPhone("300 123 4567", "COP", language)).toEqual({ ok: true, digits: "573001234567" });
      expect(normaliseWhatsapp("CO", "300 123 4567", language)).toEqual({ ok: true, value: "573001234567" });
    }
  });
});

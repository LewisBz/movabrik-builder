import { describe, expect, it } from "vitest";
import { formatMoney } from "@/contract";
import { buildMerchantMessage, buildOrderMessage, buildWhatsappUrl, MESSAGE_MAX_LENGTH, type OrderMessageInput } from "./whatsapp-message";

const customer = { name: "María Pérez", phone: "3001234567", address: "Calle 10 # 5-20 & apto 301", city: "Medellín", notes: "" };

function input(overrides: Partial<OrderMessageInput> = {}): OrderMessageInput {
  return {
    language: "es",
    storeName: "Casa Esencia",
    orderNumber: "ORD-000042",
    lines: [
      { title: "Amber oud 50 ml", quantity: 2, unitPrice: 184000, lineTotal: 368000 },
      { title: "Rose 30 ml", quantity: 1, unitPrice: 92000, lineTotal: 92000 },
    ],
    total: 460000,
    currency: "COP",
    customer,
    ...overrides,
  };
}

describe("order message", () => {
  it("has the greeting, the order number, every line with quantity and price, the total and the payment", () => {
    const text = buildOrderMessage(input());
    expect(text).toContain("Hola");
    expect(text).toContain("Casa Esencia");
    expect(text).toContain("ORD-000042");
    expect(text).toContain("2 x Amber oud 50 ml");
    expect(text).toContain(formatMoney(184000, "COP", "es-CO"));
    expect(text).toContain("1 x Rose 30 ml");
    expect(text).toContain(formatMoney(460000, "COP", "es-CO"));
    expect(text).toContain("Pago contra entrega");
    expect(text).toContain("María Pérez");
    expect(text).toContain("Calle 10 # 5-20 & apto 301");
    expect(text).toContain("Medellín");
  });

  it("writes the English version in English", () => {
    const text = buildOrderMessage(input({ language: "en" }));
    expect(text).toContain("Hello");
    expect(text).toContain("Cash on delivery");
    expect(text).toContain("Total");
    expect(text).not.toContain("Pago contra entrega");
  });

  it("uses line breaks and leaves out an empty notes line", () => {
    const text = buildOrderMessage(input());
    expect(text.split("\n").length).toBeGreaterThan(8);
    expect(text).not.toMatch(/Notas:|Notes:/);
  });

  it("includes the notes when there are some, on one line", () => {
    const text = buildOrderMessage(input({ customer: { ...customer, notes: "Tocar el timbre\ndos veces" } }));
    expect(text).toContain("Notas: Tocar el timbre dos veces");
  });

  it("contains no emoji, even when a product title has one", () => {
    const text = buildOrderMessage(input({ lines: [{ title: "Vela 🕯️ aroma", quantity: 1, unitPrice: 1000, lineTotal: 1000 }] }));
    expect(text).toContain("1 x Vela aroma");
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("stays within the length cap and says how many lines were left out", () => {
    const lines = Array.from({ length: 50 }, (_, index) => ({
      title: `Producto de catálogo número ${index} con un nombre largo`,
      quantity: 1,
      unitPrice: 1000,
      lineTotal: 1000,
    }));
    const text = buildOrderMessage(input({ lines, total: 50000, customer: { ...customer, notes: "x".repeat(300) } }));
    expect(text.length).toBeLessThanOrEqual(MESSAGE_MAX_LENGTH);
    expect(text).toMatch(/y \d+ productos más/);
    expect(text).toContain("ORD-000042");
    expect(text).toContain("Total");
  });

  it("counts a single left out line in the singular", () => {
    const line = { title: "Vela ".repeat(120), quantity: 1, unitPrice: 1000, lineTotal: 1000 };
    expect(buildOrderMessage(input({ lines: [line, line] }))).toContain("y 1 producto más");
    expect(buildOrderMessage(input({ lines: [line, line], language: "en" }))).toContain("and 1 more product\n");
  });

  it("builds a wa.me link that decodes back to the exact message, with accents and symbols", () => {
    const text = buildOrderMessage(input({ customer: { ...customer, notes: "10% & 2+1 #3" } }));
    const url = buildWhatsappUrl("573001112233", text);
    expect(url?.startsWith("https://wa.me/573001112233?text=")).toBe(true);
    const encoded = url?.split("?text=")[1] ?? "";
    expect(encoded).not.toContain(" ");
    expect(decodeURIComponent(encoded)).toBe(text);
    expect(encoded).toContain("%26");
    expect(encoded).toContain("%23");
    expect(encoded).toContain("%25");
    expect(encoded).toContain("%2B");
  });

  it("has no link when the store has no number, or the number is not digits", () => {
    expect(buildWhatsappUrl(null, "hola")).toBeNull();
    expect(buildWhatsappUrl("+57 300", "hola")).toBeNull();
  });
});

describe("message from the store to its customer", () => {
  it("speaks as the store, greets the customer and asks to confirm the order", () => {
    const text = buildMerchantMessage(input());
    expect(text.split("\n")[0]).toBe("Hola María Pérez, te escribimos de Casa Esencia. Recibimos tu pedido ORD-000042.");
    expect(text).not.toContain("quiero confirmar mi pedido");
    expect(text).toContain("2 x Amber oud 50 ml");
    expect(text).toContain("Dirección: Calle 10 # 5-20 & apto 301");
    expect(text).toContain("Pago contra entrega");
    expect(text.split("\n").at(-1)).toBe("¿Nos confirmas que estos datos están bien para enviarlo?");
  });

  it("writes the English version in English", () => {
    const text = buildMerchantMessage(input({ language: "en" }));
    expect(text.split("\n")[0]).toBe("Hello María Pérez, this is Casa Esencia. We received your order ORD-000042.");
    expect(text.split("\n").at(-1)).toBe("Can you confirm that these details are right, so we can send it?");
  });

  it("keeps the question at the end, whatever the size of the order", () => {
    const lines = Array.from({ length: 60 }, (_, index) => ({ title: `Product number ${index}`, quantity: 1, unitPrice: 1000, lineTotal: 1000 }));
    const text = buildMerchantMessage(input({ lines }));
    expect(text.length).toBeLessThanOrEqual(MESSAGE_MAX_LENGTH);
    expect(text).toContain("productos más");
    expect(text.endsWith("para enviarlo?")).toBe(true);
  });
});

describe("chat link without a text", () => {
  it("opens the chat with nothing written", () => {
    expect(buildWhatsappUrl("573001234567", "")).toBe("https://wa.me/573001234567");
  });
});

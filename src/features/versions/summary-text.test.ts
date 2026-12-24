import { describe, expect, it } from "vitest";
import { summarizeDiff } from "@/contract";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { noteText, summaryText } from "./summary-text";

async function draft() {
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  await gateway.startDemo();
  const store = await gateway.getMyStore();
  if (!store.ok || store.data === null) throw new Error("store missing");
  const revisions = await gateway.listRevisions(store.data.id);
  if (!revisions.ok || revisions.data[0] === undefined) throw new Error("draft missing");
  return revisions.data[0].snapshot;
}

describe("summaryText", () => {
  it("leaves the English text of the contract alone", () => {
    expect(summaryText("Theme updated · Edited 5 sections", "en")).toBe("Theme updated · Edited 5 sections");
  });

  it("reads in Spanish every sentence the contract writes", async () => {
    const before = await draft();
    const [first, second, ...rest] = before.sections;
    if (first === undefined || second === undefined) throw new Error("sections missing");
    const next = {
      ...before,
      language: before.language === "en" ? ("es" as const) : ("en" as const),
      theme: { ...before.theme, scale: before.theme.scale === "lg" ? ("sm" as const) : ("lg" as const) },
      sections: [...rest, { ...first, id: "new-one" }, second],
    };
    for (const summary of [summarizeDiff(null, before), summarizeDiff(before, next), summarizeDiff(next, before), summarizeDiff(before, before)]) {
      expect(summaryText(summary, "es")).not.toMatch(/[Ss]ections?|changed|updated|Created|Edited|reordered|No changes/);
    }
    expect(summaryText("Language changed · Edited 1 section", "es")).toBe("Cambió el idioma · 1 sección editada");
  });

  it("keeps a sentence it does not know", () => {
    expect(summaryText("Imported from a file · Theme updated", "es")).toBe("Imported from a file · Cambió el diseño");
  });
});

describe("noteText", () => {
  it("translates what the server wrote and keeps what the merchant wrote", () => {
    expect(noteText("Generated: quiero vender perfumes", "es")).toBe("Solicitud: quiero vender perfumes");
    expect(noteText("Initial draft", "es")).toBe("Primer borrador");
    expect(noteText("Rebajas de enero", "es")).toBe("Rebajas de enero");
    expect(noteText("Generated: dark perfume shop", "en")).toBe("Generated: dark perfume shop");
  });
});

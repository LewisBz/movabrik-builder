import { describe, expect, it } from "vitest";
import { LIMITS } from "@/contract";
import { checkText, removeListDrafts } from "./field-rules";

describe("checkText", () => {
  it("keeps the trimmed value when the text is within the limits", () => {
    expect(checkText(LIMITS.headline, "  Summer shoes  ")).toEqual({ ok: true, value: "Summer shoes" });
  });

  it("asks for something when the field is blank", () => {
    expect(checkText(LIMITS.headline, "   ")).toEqual({ ok: false, message: "Write something here." });
  });

  it("names the minimum when the text is too short", () => {
    expect(checkText(LIMITS.storeName, "A")).toEqual({ ok: false, message: "Write at least 2 characters." });
  });

  it("names the maximum when the text is too long", () => {
    const result = checkText(LIMITS.ctaText, "x".repeat(LIMITS.ctaText.max + 1));
    expect(result).toEqual({ ok: false, message: `Keep it to ${LIMITS.ctaText.max} characters or fewer.` });
  });

  it("accepts exactly the limits", () => {
    expect(checkText(LIMITS.trustText, "x".repeat(LIMITS.trustText.max)).ok).toBe(true);
    expect(checkText(LIMITS.trustText, "x".repeat(LIMITS.trustText.max + 1)).ok).toBe(false);
  });
});

describe("wrong texts of a list item that is removed", () => {
  const draft = (index: number) => ({
    key: `trust.badges.${index}.text`,
    sectionId: "trust",
    field: `badges.${index}.text`,
    label: `Badge ${index + 1} text`,
    text: `typed ${index}`,
    message: "wrong",
  });

  it("forgets that one and moves the later ones up, keeping the rest", () => {
    const other = { ...draft(0), key: "footer.text", sectionId: "footer", field: "text", label: "Closing text" };
    const before = Object.fromEntries([draft(0), draft(1), draft(2), other].map((item) => [item.key, item]));
    const after = removeListDrafts(before, "trust.badges", 1);
    expect(Object.keys(after)).toEqual(["trust.badges.0.text", "trust.badges.1.text", "footer.text"]);
    expect(after["trust.badges.1.text"]).toEqual({ ...draft(1), text: "typed 2" });
  });
});

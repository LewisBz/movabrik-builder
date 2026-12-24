import { describe, expect, it, vi } from "vitest";
import { BODY_FONTS, HEADING_FONTS } from "@/contract";

vi.mock("next/font/google", () => {
  const loader = (options: { variable?: string }) => ({ className: "font-stub", variable: options.variable ?? "", style: {} });
  return {
    Cormorant_Garamond: loader,
    Inter: loader,
    Lato: loader,
    Montserrat: loader,
    Open_Sans: loader,
    Oswald: loader,
    Playfair_Display: loader,
    Poppins: loader,
    Roboto: loader,
  };
});

const { FONT_CLASS_NAMES, storeFontClassNames } = await import("./fonts");

describe("store fonts", () => {
  it.each([...HEADING_FONTS, ...BODY_FONTS])("has a loader for %s", (font) => {
    expect(FONT_CLASS_NAMES[font]).toMatch(/^--font-store-/);
  });

  it("loads only the heading and body fonts a store uses", () => {
    const classes = storeFontClassNames({ headingFont: "Oswald", bodyFont: "Roboto" });
    expect(classes.split(" ")).toEqual([FONT_CLASS_NAMES.Oswald, FONT_CLASS_NAMES.Roboto]);
  });
});

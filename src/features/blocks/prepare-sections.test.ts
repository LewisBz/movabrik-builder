import { describe, expect, it } from "vitest";
import { createDefaultSnapshot, type Section } from "@/contract";
import { prepareSections } from "./prepare-sections";

function defaults(): Section[] {
  return structuredClone(createDefaultSnapshot("Casa Prueba").sections);
}

function labelsOf(result: ReturnType<typeof prepareSections>): string[] {
  return result.map((item) => (item.status === "valid" ? item.section.type : `invalid:${item.label}`));
}

describe("prepareSections", () => {
  it("keeps valid sections in their order", () => {
    const result = prepareSections(defaults());
    expect(labelsOf(result)).toEqual(["Navbar", "HeroBanner", "ProductGrid", "TrustBadges", "Footer"]);
  });

  it("marks a section whose props fail the schema as invalid and keeps the others", () => {
    const sections: unknown[] = defaults();
    sections[1] = { id: "hero", type: "HeroBanner", props: { headline: 42 } };
    const result = prepareSections(sections);
    expect(labelsOf(result)).toEqual(["Navbar", "invalid:Hero banner", "ProductGrid", "TrustBadges", "Footer"]);
  });

  it("names an unknown block type as an unknown block", () => {
    const result = prepareSections([{ id: "x", type: "Carousel", props: {} }]);
    expect(labelsOf(result)).toEqual(["invalid:Unknown"]);
  });

  it("treats a section whose property getter throws as invalid instead of failing the store", () => {
    const hostile = {
      id: "hero",
      type: "HeroBanner",
      get props(): never {
        throw new Error("boom");
      },
    };
    expect(labelsOf(prepareSections([hostile]))).toEqual(["invalid:Hero banner"]);
  });

  it("rejects a second section with an id already in use", () => {
    const sections = defaults();
    sections.push({ ...sections[3], type: "TrustBadges" } as Section);
    const result = prepareSections(sections);
    expect(result[5]?.status).toBe("invalid");
  });

  it("allows one Navbar, only at the start", () => {
    const sections = defaults();
    const navbar = sections[0];
    if (!navbar) throw new Error("template without navbar");
    expect(labelsOf(prepareSections([navbar, navbar.type === "Navbar" ? { ...navbar, id: "nav-2" } : navbar]))).toEqual([
      "Navbar",
      "invalid:Navbar",
    ]);
    expect(labelsOf(prepareSections([sections[1] as Section, navbar]))).toEqual(["HeroBanner", "invalid:Navbar"]);
  });

  it("allows one Footer, only at the end", () => {
    const sections = defaults();
    const footer = sections[4];
    if (!footer) throw new Error("template without footer");
    expect(labelsOf(prepareSections([footer, sections[1] as Section]))).toEqual(["invalid:Footer", "HeroBanner"]);
  });

  it("allows repeating hero, grid and badges", () => {
    const sections = defaults();
    const hero = sections[1];
    if (!hero) throw new Error("template without hero");
    const result = prepareSections([hero, { ...hero, id: "hero-2" }]);
    expect(labelsOf(result)).toEqual(["HeroBanner", "HeroBanner"]);
  });
});

import { describe, expect, it } from "vitest";
import { localPath, withoutLanguage } from "./paths";

describe("localPath", () => {
  it("keeps the English addresses as they are", () => {
    expect(localPath("/", "en")).toBe("/");
    expect(localPath("/login?next=%2Forders", "en")).toBe("/login?next=%2Forders");
  });

  it("puts the language before the pages that have one address for each", () => {
    expect(localPath("/", "es")).toBe("/es");
    expect(localPath("/signup", "es")).toBe("/es/signup");
    expect(localPath("/login?next=%2Forders", "es")).toBe("/es/login?next=%2Forders");
    expect(localPath("/#plans", "es")).toBe("/es#plans");
  });

  it("goes from one language to the other", () => {
    expect(localPath("/es/login?next=%2Forders", "en")).toBe("/login?next=%2Forders");
    expect(localPath("/es", "en")).toBe("/");
    expect(localPath("/es/signup", "es")).toBe("/es/signup");
  });

  it("leaves the pages with a single address alone", () => {
    expect(localPath("/builder", "es")).toBe("/builder");
    expect(localPath("/s/es", "es")).toBe("/s/es");
  });
});

describe("withoutLanguage", () => {
  it("does not take a name that only starts like a language", () => {
    expect(withoutLanguage("/esencia")).toBe("/esencia");
    expect(withoutLanguage("/es/login")).toBe("/login");
  });
});

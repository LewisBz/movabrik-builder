import { describe, expect, it } from "vitest";
import { DEFAULT_SITE_URL, resolveSiteUrl } from "./site";

describe("resolveSiteUrl", () => {
  it("falls back to the local default when unset", () => {
    expect(resolveSiteUrl(undefined)).toBe(DEFAULT_SITE_URL);
    expect(resolveSiteUrl("")).toBe(DEFAULT_SITE_URL);
  });

  it("keeps only the origin of a valid http or https URL", () => {
    expect(resolveSiteUrl("https://shop.example.test/some/path")).toBe("https://shop.example.test");
  });

  it("refuses values that are not web URLs", () => {
    expect(resolveSiteUrl("not a url")).toBe(DEFAULT_SITE_URL);
    expect(resolveSiteUrl("javascript:alert(1)")).toBe(DEFAULT_SITE_URL);
  });
});

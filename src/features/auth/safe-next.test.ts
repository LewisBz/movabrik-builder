import { describe, expect, it } from "vitest";
import { safeNextPath, signInHref } from "./safe-next";

describe("signInHref", () => {
  it("opens the sign-in page of the language, with the path to return to", () => {
    expect(signInHref("/builder")).toBe("/login?next=%2Fbuilder");
    expect(signInHref("/builder", "es")).toBe("/es/login?next=%2Fbuilder");
    expect(signInHref("/es/create-store", "es")).toBe("/es/login?next=%2Fes%2Fcreate-store");
  });

  it("still refuses another site in Spanish", () => {
    expect(signInHref("//evil.com", "es")).toBe("/es/login?next=%2Fbuilder");
  });
});

describe("safeNextPath", () => {
  it.each([undefined, null, ""])("falls back to the builder when next is %j", (raw) => {
    expect(safeNextPath(raw)).toBe("/builder");
  });

  it("keeps an internal path, with its query and hash", () => {
    expect(safeNextPath("/products")).toBe("/products");
    expect(safeNextPath("/orders?status=new#list")).toBe("/orders?status=new#list");
    expect(safeNextPath("/builder", "/products")).toBe("/builder");
  });

  it.each([
    "//evil.com",
    "///evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "\\/evil.com",
    "/%5Cevil.com",
    "/%2F%2Fevil.com",
    "%2F%2Fevil.com",
    "%2f%2fevil.com",
    "https://evil.com",
    "http://evil.com/builder",
    "javascript:alert(1)",
    "evil.com",
    " //evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    "/%09/evil.com",
    "/%E0%A4%A",
    "/.//evil.com",
    "/..//evil.com",
    "/a/..//evil.com",
    "/%2e//evil.com",
    "/.%2f/evil.com",
    "/./%2Fevil.com",
  ])("refuses %j and uses the fallback", (raw) => {
    expect(safeNextPath(raw, "/login")).toBe("/login");
  });
});

import { describe, expect, it } from "vitest";
import { storeCacheTag } from "./cache";

describe("storeCacheTag", () => {
  it("names the cache entry of one store", () => {
    expect(storeCacheTag("casa-esencia")).toBe("store:casa-esencia");
  });

  it("gives different stores different tags", () => {
    expect(storeCacheTag("a")).not.toBe(storeCacheTag("b"));
  });
});

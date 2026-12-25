import { describe, expect, it } from "vitest";
import { createMemoryPhotos } from "@/test/database/memory-photos";
import { servePhoto } from "./serve";

const ID = `photo-${"a".repeat(32)}` as const;

describe("the address of a photo", () => {
  it("answers the file, to be kept for a year", async () => {
    const storage = createMemoryPhotos();
    await storage.put(ID, new Uint8Array([1, 2, 3]), "image/webp");
    const response = await servePhoto(storage, ID);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/webp");
    expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("answers 404 without caching for a photo that is not there, and for anything that is not a photo id", async () => {
    const storage = createMemoryPhotos();
    for (const id of [ID, "../secrets", "photo-xyz", ""]) {
      const response = await servePhoto(storage, id);
      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  });
});

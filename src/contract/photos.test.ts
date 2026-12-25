import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ASSET_MANIFEST } from "./catalogs";
import { assetRefSchema } from "./photo-schemas";
import { PHOTO_MAX_BYTES, inspectPhoto } from "./photos";

describe("assetRefSchema", () => {
  it("takes the image bank and photo ids, and no address", () => {
    const photo = `photo-${"0123456789abcdef".repeat(2)}`;
    expect(assetRefSchema.safeParse("neutral-texture-01").success).toBe(true);
    expect(assetRefSchema.safeParse(photo).success).toBe(true);
    for (const wrong of ["photo-1", `${photo}0`, `${photo}/../x`, `https://x.test/${photo}`, `${photo}\n`, "photo-"]) {
      expect(assetRefSchema.safeParse(wrong).success, wrong).toBe(false);
    }
  });
});

describe("inspectPhoto", () => {
  it.each(ASSET_MANIFEST)("reads the real size of $assetId", ({ assetId, width, height }) => {
    const bytes = readFileSync(join(process.cwd(), "public", "assets", `${assetId}.webp`));
    expect(inspectPhoto(bytes)).toEqual({ contentType: "image/webp", width, height });
  });

  it("reads a JPEG past the segments a camera writes first", () => {
    const camera = [0xff, 0xe1, 0x00, 0x06, 1, 2, 3, 4];
    const frame = [0xff, 0xc0, 0x00, 0x11, 8, 0x03, 0x84, 0x04, 0xb0, 3];
    expect(inspectPhoto(new Uint8Array([0xff, 0xd8, ...camera, ...frame]))).toEqual({ contentType: "image/jpeg", width: 1200, height: 900 });
  });

  it("refuses what is not a picture, is cut short, is too large in bytes or in pixels", () => {
    const text = (value: string) => new TextEncoder().encode(value);
    const webp = readFileSync(join(process.cwd(), "public", "assets", "neutral-texture-01.webp"));
    const huge = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 8, 0xff, 0xff, 0xff, 0xff, 3]);
    const padded = new Uint8Array(PHOTO_MAX_BYTES + 1);
    padded.set(webp.subarray(0, 100));
    const wrong = [text(""), text("<svg onload='alert(1)'></svg>".repeat(3)), text("GIF89a".repeat(9)), webp.subarray(0, 20), new Uint8Array([0xff, 0xd8, 0xff, 0xe1]), huge, padded];
    for (const bytes of wrong) expect(inspectPhoto(bytes)).toBeNull();
  });
});

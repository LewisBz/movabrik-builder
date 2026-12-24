import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ASSET_MANIFEST } from "@/contract";
import { webpDimensions } from "./test-utils/webp-dimensions";

const ASSET_DIR = join(process.cwd(), "public", "assets");
const MAX_BYTES = 200 * 1024;

describe("image bank files", () => {
  it.each(ASSET_MANIFEST)("$assetId has a WebP file whose real size matches the manifest", (asset) => {
    const { width, height } = webpDimensions(join(ASSET_DIR, `${asset.assetId}.webp`));
    expect({ width, height }).toEqual({ width: asset.width, height: asset.height });
  });

  it.each(ASSET_MANIFEST)("$assetId is no larger than 200 KB", (asset) => {
    expect(statSync(join(ASSET_DIR, `${asset.assetId}.webp`)).size).toBeLessThanOrEqual(MAX_BYTES);
  });

  it.each(ASSET_MANIFEST)("$assetId is credited in CREDITS.md", (asset) => {
    expect(readFileSync(join(ASSET_DIR, "CREDITS.md"), "utf8")).toContain(`${asset.assetId}.webp`);
  });
});

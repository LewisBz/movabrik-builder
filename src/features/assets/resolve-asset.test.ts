import { describe, expect, it } from "vitest";
import { ASSET_MANIFEST } from "@/contract";
import { FOCAL_POINTS } from "./focal-points";
import { ASSET_BASE_URL, resolveAsset } from "./resolve-asset";

describe("resolveAsset", () => {
  it("returns null for an unknown id", () => {
    expect(resolveAsset("does-not-exist-99")).toBeNull();
    expect(resolveAsset("")).toBeNull();
  });

  it.each(ASSET_MANIFEST)("resolves $assetId to its file and manifest data", (asset) => {
    expect(resolveAsset(asset.assetId)).toEqual({
      src: `${ASSET_BASE_URL}/${asset.assetId}.webp`,
      alt: asset.alt,
      resizable: true,
      width: asset.width,
      height: asset.height,
      focalPoint: FOCAL_POINTS[asset.assetId],
    });
  });

  it("builds every path from one base URL", () => {
    expect(ASSET_BASE_URL).toBe("/assets");
  });
});

import { z } from "zod";
import { ASSET_IDS } from "./catalogs";
import { PHOTO_SIDE_LIMIT } from "./photos";
import { idSchema } from "./primitives";

export const photoIdSchema = z.templateLiteral(["photo-", z.string().regex(/^[0-9a-f]{32}$/)]);

// The picture of a product or a section: one of the image bank, or a photo of the business. Never an address.
export const assetRefSchema = z.union([z.enum(ASSET_IDS), photoIdSchema]);
export type AssetRef = z.infer<typeof assetRefSchema>;

export const PhotoSchema = z.strictObject({
  id: photoIdSchema,
  storeId: idSchema,
  width: z.number().int().min(1).max(PHOTO_SIDE_LIMIT),
  height: z.number().int().min(1).max(PHOTO_SIDE_LIMIT),
  createdAt: z.iso.datetime(),
});
export type Photo = z.infer<typeof PhotoSchema>;

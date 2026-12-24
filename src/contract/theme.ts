import { z } from "zod";
import { BODY_FONTS, HEADING_FONTS, PALETTE_IDS, RADII, SCALES } from "./catalogs";

export const ThemeSchema = z.strictObject({
  paletteId: z.enum(PALETTE_IDS),
  headingFont: z.enum(HEADING_FONTS),
  bodyFont: z.enum(BODY_FONTS),
  scale: z.enum(SCALES),
  radius: z.enum(RADII),
});

export type Theme = z.infer<typeof ThemeSchema>;

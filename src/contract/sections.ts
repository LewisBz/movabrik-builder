import { z } from "zod";
import { TRUST_ICONS } from "./catalogs";
import { CompositionPropsSchema } from "./composition";
import {
  LIMITS,
  MAX_FEATURED_PRODUCTS,
  MAX_NAV_LINKS,
  TRUST_BADGES_RANGE,
} from "./limits";
import { assetRefSchema } from "./photo-schemas";
import { idSchema, textSchema } from "./primitives";

export const SECTION_TYPES = ["Navbar", "HeroBanner", "Composition", "ProductGrid", "TrustBadges", "Footer"] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export const NavLinkSchema = z.strictObject({
  label: textSchema(LIMITS.linkLabel),
  targetSectionId: idSchema,
});

const LinkListSchema = z.array(NavLinkSchema).max(MAX_NAV_LINKS);

export const NavbarPropsSchema = z.strictObject({
  storeName: textSchema(LIMITS.storeName),
  links: LinkListSchema,
  showCart: z.boolean(),
});

export const HeroPropsSchema = z.strictObject({
  headline: textSchema(LIMITS.headline),
  subheadline: textSchema(LIMITS.subheadline),
  ctaText: textSchema(LIMITS.ctaText),
  assetId: assetRefSchema,
  alignment: z.enum(["left", "center"]),
});

export const ProductGridPropsSchema = z.strictObject({
  title: textSchema(LIMITS.sectionTitle),
  columns: z.union([z.literal(2), z.literal(3), z.literal(4)]),
  showPrice: z.boolean(),
  filter: z.enum(["all", "featured"]),
  featuredProductIds: z
    .array(idSchema)
    .max(MAX_FEATURED_PRODUCTS)
    .refine((ids) => new Set(ids).size === ids.length, "Featured products must be unique"),
});

export const TrustBadgeSchema = z.strictObject({
  icon: z.enum(TRUST_ICONS),
  text: textSchema(LIMITS.trustText),
});

export const TrustBadgesPropsSchema = z.strictObject({
  badges: z.array(TrustBadgeSchema).min(TRUST_BADGES_RANGE.min).max(TRUST_BADGES_RANGE.max),
});

export const FooterPropsSchema = z.strictObject({
  text: textSchema(LIMITS.footerText),
  contact: textSchema(LIMITS.contact),
  links: LinkListSchema,
});

export const SectionSchema = z.discriminatedUnion("type", [
  z.strictObject({ id: idSchema, type: z.literal("Navbar"), props: NavbarPropsSchema }),
  z.strictObject({ id: idSchema, type: z.literal("HeroBanner"), props: HeroPropsSchema }),
  z.strictObject({ id: idSchema, type: z.literal("Composition"), props: CompositionPropsSchema }),
  z.strictObject({ id: idSchema, type: z.literal("ProductGrid"), props: ProductGridPropsSchema }),
  z.strictObject({ id: idSchema, type: z.literal("TrustBadges"), props: TrustBadgesPropsSchema }),
  z.strictObject({ id: idSchema, type: z.literal("Footer"), props: FooterPropsSchema }),
]);

export type Section = z.infer<typeof SectionSchema>;
export type NavLink = z.infer<typeof NavLinkSchema>;
export type TrustBadge = z.infer<typeof TrustBadgeSchema>;

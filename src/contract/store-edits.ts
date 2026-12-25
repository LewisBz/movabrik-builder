import { z } from "zod";
import { LANGUAGES } from "./catalogs";
import { TEXT_SIZES } from "./composition";
import { CompositionEditSchema } from "./composition-edits";
import { LIMITS, MAX_SECTIONS } from "./limits";
import { idSchema, textSchema } from "./primitives";
import {
  FooterPropsSchema,
  HeroPropsSchema,
  NavbarPropsSchema,
  ProductGridPropsSchema,
  SECTION_TYPES,
  TrustBadgesPropsSchema,
} from "./sections";
import { ThemeSchema } from "./theme";

// The closed list of changes that the assistant can ask for. It never writes a page: it names a change, and ordinary code
// makes it. What is not in this list cannot happen, whatever a request or a product name says.

export const MAX_STORE_EDITS = 20;

// Only the values to change. The others stay as they are.
function some<T extends z.ZodRawShape>(schema: z.ZodObject<T, z.core.$strict>) {
  return schema.partial().refine((values) => Object.keys(values).length > 0, "Nothing to change");
}

const section = idSchema;

export const StoreEditSchema = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("setTheme"), theme: some(ThemeSchema) }),
  // The language of the buttons and messages of the store. The words of its sections are changes of their own.
  z.strictObject({ op: z.literal("setLanguage"), language: z.enum(LANGUAGES) }),

  z.strictObject({ op: z.literal("setHeader"), section, props: some(NavbarPropsSchema) }),
  z.strictObject({ op: z.literal("setBanner"), section, props: some(HeroPropsSchema) }),
  z.strictObject({ op: z.literal("setProducts"), section, props: some(ProductGridPropsSchema) }),
  z.strictObject({ op: z.literal("setBadges"), section, props: some(TrustBadgesPropsSchema) }),
  z.strictObject({ op: z.literal("setFooter"), section, props: some(FooterPropsSchema) }),

  // Turns a banner into layers called title, lead, button and image, which can change one by one.
  z.strictObject({ op: z.literal("customizeSection"), section }),
  z.strictObject({ op: z.literal("editLayer"), section, edit: CompositionEditSchema }),
  // Bigger or smaller by some steps, so nobody has to work out a size. Without `on` it changes on every screen.
  z.strictObject({
    op: z.literal("scaleLayer"),
    section,
    layer: idSchema,
    by: z.number().int().min(-TEXT_SIZES.max).max(TEXT_SIZES.max).refine((by) => by !== 0, "Nothing to change"),
    on: z.literal("phone").optional(),
  }),
  z.strictObject({ op: z.literal("showOnPhone"), section, layer: idSchema, shown: z.boolean() }),

  // A new section gets a free id, so the changes after it in the list can name it.
  z.strictObject({ op: z.literal("addSection"), section, type: z.enum(SECTION_TYPES) }),
  // The first place of the page is 0.
  z.strictObject({ op: z.literal("moveSection"), section, place: z.number().int().min(0).max(MAX_SECTIONS - 1) }),
  z.strictObject({ op: z.literal("removeSection"), section }),
]);

export type StoreEdit = z.infer<typeof StoreEditSchema>;

// What the assistant answers to a request: the changes, in order, and what it says about them. Without changes the reply
// says why.
export const EditProposalSchema = z.strictObject({
  reply: textSchema(LIMITS.reply),
  edits: z.array(StoreEditSchema).max(MAX_STORE_EDITS),
});

export type EditProposal = z.infer<typeof EditProposalSchema>;

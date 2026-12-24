import { z } from "zod";
import { LANGUAGES, SCHEMA_VERSION, SectionSchema, ThemeSchema, type StoreSnapshot } from "@/contract";
import { prepareSections } from "./prepare-sections";

// Reading a stored snapshot is tolerant; only writing one (generation, saving) validates it strictly.
// A product that no longer resolves is not an error here: the blocks skip it.

const EnvelopeSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  language: z.enum(LANGUAGES).catch("en"),
  theme: ThemeSchema,
  sections: z.array(z.unknown()),
});

// The sections that can be shown, in order. Returns null when there is no valid theme or no valid section.
export function readStoredSnapshot(input: unknown): StoreSnapshot | null {
  const envelope = EnvelopeSchema.safeParse(input);
  if (!envelope.success) return null;
  // Shape first, so a damaged section does not count when the placement rules look at first and last.
  const shaped = envelope.data.sections.filter((section) => SectionSchema.safeParse(section).success);
  const sections = prepareSections(shaped).flatMap((item) => (item.status === "valid" ? [item.section] : []));
  return sections.length === 0 ? null : { ...envelope.data, sections };
}

function featuredIdsOf(snapshot: StoreSnapshot): string[] {
  const sections = readStoredSnapshot(snapshot)?.sections ?? [];
  return sections.flatMap((section) => (section.type === "ProductGrid" ? section.props.featuredProductIds : []));
}

export interface FeaturedProblems {
  // Featured products that are no longer in the catalogue.
  readonly missing: number;
  // Featured products that have no price yet, so visitors cannot see them.
  readonly unpriced: number;
}

export function featuredProblems(
  snapshot: StoreSnapshot,
  products: readonly { readonly id: string; readonly price: number }[],
): FeaturedProblems {
  const prices = new Map(products.map((product) => [product.id, product.price]));
  const featured = [...new Set(featuredIdsOf(snapshot))];
  return {
    missing: featured.filter((id) => !prices.has(id)).length,
    unpriced: featured.filter((id) => prices.get(id) === 0).length,
  };
}

// The copy that can be saved: the write rules refuse a product that is not in the catalogue.
export function dropMissingProducts(snapshot: StoreSnapshot, productIds: readonly string[]): StoreSnapshot {
  const known = new Set(productIds);
  return {
    ...snapshot,
    sections: snapshot.sections.map((section) =>
      section.type === "ProductGrid"
        ? { ...section, props: { ...section.props, featuredProductIds: section.props.featuredProductIds.filter((id) => known.has(id)) } }
        : section,
    ),
  };
}

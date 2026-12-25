import { z } from "zod";
import { LANGUAGES } from "./catalogs";
import { MAX_SECTIONS, MIN_SECTIONS } from "./limits";
import { isPhotoId } from "./photos";
import { SectionSchema, type Section } from "./sections";
import { ThemeSchema } from "./theme";

export const SCHEMA_VERSION = "1.0";

export const StoreSnapshotSchema = z
  .strictObject({
    schemaVersion: z.literal(SCHEMA_VERSION),
    language: z.enum(LANGUAGES),
    theme: ThemeSchema,
    sections: z.array(SectionSchema).min(MIN_SECTIONS).max(MAX_SECTIONS),
  })
  .superRefine((snapshot, ctx) => {
    const ids = snapshot.sections.map((section) => section.id);

    snapshot.sections.forEach((section, index) => {
      if (ids.indexOf(section.id) !== index) {
        ctx.addIssue({ code: "custom", message: `Duplicate section id: ${section.id}`, path: ["sections", index, "id"] });
      }
    });

    const navbars = indexesOf(snapshot.sections, "Navbar");
    navbars.slice(1).forEach((index) => {
      ctx.addIssue({ code: "custom", message: "A snapshot allows one Navbar", path: ["sections", index, "type"] });
    });
    const navbarIndex = navbars[0];
    if (navbarIndex !== undefined && navbarIndex !== 0) {
      ctx.addIssue({ code: "custom", message: "The Navbar must be the first section", path: ["sections", navbarIndex, "type"] });
    }

    const footers = indexesOf(snapshot.sections, "Footer");
    footers.slice(1).forEach((index) => {
      ctx.addIssue({ code: "custom", message: "A snapshot allows one Footer", path: ["sections", index, "type"] });
    });
    const footerIndex = footers[0];
    if (footerIndex !== undefined && footerIndex !== snapshot.sections.length - 1) {
      ctx.addIssue({ code: "custom", message: "The Footer must be the last section", path: ["sections", footerIndex, "type"] });
    }

    snapshot.sections.forEach((section, index) => {
      if (section.type !== "Navbar" && section.type !== "Footer") return;
      section.props.links.forEach((link, linkIndex) => {
        if (!ids.includes(link.targetSectionId)) {
          ctx.addIssue({
            code: "custom",
            message: `Link target does not exist: ${link.targetSectionId}`,
            path: ["sections", index, "props", "links", linkIndex, "targetSectionId"],
          });
        }
      });
    });
  });

export type StoreSnapshot = z.infer<typeof StoreSnapshotSchema>;

function indexesOf(sections: readonly Section[], type: Section["type"]): number[] {
  return sections.flatMap((section, index) => (section.type === type ? [index] : []));
}

export interface ValidationIssue {
  readonly path: string;
  readonly message: string;
}

export type ValidationResult =
  | { readonly ok: true; readonly data: StoreSnapshot }
  | { readonly ok: false; readonly issues: readonly ValidationIssue[] };

// The photos a snapshot shows, each once.
export function photoIdsOf(snapshot: StoreSnapshot): string[] {
  const used = snapshot.sections.flatMap((section) => {
    if (section.type === "HeroBanner") return [section.props.assetId];
    if (section.type === "Composition") return section.props.layers.flatMap((layer) => (layer.kind === "image" ? [layer.assetId] : []));
    return [];
  });
  return [...new Set(used.filter(isPhotoId))];
}

// With photoIds, the snapshot may only show those photos. The browser leaves it out: the server checks them on saving.
export function validateSnapshot(input: unknown, productIds: Iterable<string>, photoIds?: Iterable<string>): ValidationResult {
  const parsed = StoreSnapshotSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.map(String).join("."),
        message: issue.message,
      })),
    };
  }

  const known = new Set(productIds);
  const issues: ValidationIssue[] = [];
  parsed.data.sections.forEach((section, sectionIndex) => {
    if (section.type !== "ProductGrid") return;
    section.props.featuredProductIds.forEach((productId, productIndex) => {
      if (!known.has(productId)) {
        issues.push({
          path: `sections.${sectionIndex}.props.featuredProductIds.${productIndex}`,
          message: `Product ${productId} is not in the catalogue`,
        });
      }
    });
  });

  if (photoIds !== undefined) {
    const owned = new Set(photoIds);
    for (const photoId of photoIdsOf(parsed.data)) {
      if (!owned.has(photoId)) issues.push({ path: "sections", message: `Photo ${photoId} does not belong to the store` });
    }
  }

  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, data: parsed.data };
}

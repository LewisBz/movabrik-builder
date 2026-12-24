import { SECTION_TYPES, SectionSchema, type Section, type SectionType } from "@/contract";
import { BLOCK_REGISTRY } from "./block-registry";

export type PreparedSection =
  | { readonly status: "valid"; readonly key: string; readonly section: Section }
  | { readonly status: "invalid"; readonly key: string; readonly label: string };

const UNKNOWN_LABEL = "Unknown";

function isSectionType(value: unknown): value is SectionType {
  return SECTION_TYPES.some((type) => type === value);
}

// The label of a section that cannot be shown, taken from the registry when the type is known.
function labelOf(raw: unknown): string {
  try {
    if (typeof raw !== "object" || raw === null || !("type" in raw)) return UNKNOWN_LABEL;
    const type: unknown = raw.type;
    return isSectionType(type) ? BLOCK_REGISTRY[type].label : UNKNOWN_LABEL;
  } catch {
    return UNKNOWN_LABEL;
  }
}

// Parses every section with its schema before anything renders. A section that is invalid, throws while being read,
// repeats an id, or breaks the placement rules (Navbar first and single, Footer last and single) is marked invalid.
// The others keep their order.
export function prepareSections(raw: readonly unknown[]): PreparedSection[] {
  const usedIds = new Set<string>();
  const usedSingles = new Set<SectionType>();

  return raw.map((item, index): PreparedSection => {
    const key = `section-${index}`;
    const invalid = (): PreparedSection => ({ status: "invalid", key, label: labelOf(item) });

    let parsed: ReturnType<typeof SectionSchema.safeParse>;
    try {
      parsed = SectionSchema.safeParse(item);
    } catch {
      return invalid();
    }
    if (!parsed.success) return invalid();

    const section = parsed.data;
    const rule = BLOCK_REGISTRY[section.type];
    if (usedIds.has(section.id)) return invalid();
    if (rule.placement === "first" && index !== 0) return invalid();
    if (rule.placement === "last" && index !== raw.length - 1) return invalid();
    if (!rule.repeatable && usedSingles.has(section.type)) return invalid();

    usedIds.add(section.id);
    usedSingles.add(section.type);
    return { status: "valid", key, section };
  });
}

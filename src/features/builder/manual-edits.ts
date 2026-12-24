import { BLOCK_REGISTRY } from "@/features/blocks/block-registry";
import { SECTION_LABELS } from "@/features/blocks/section-labels";
import { MAX_SECTIONS, MIN_SECTIONS, SECTION_TYPES, validateSnapshot, type Section, type SectionType, type StoreSnapshot, type Theme } from "@/contract";
import type { Language } from "@/i18n/language";
import { MANUAL_EDITS_COPY } from "./manual-edits-copy";

// Every manual edit is a pure function from one snapshot to the next. Each result passes validateSnapshot,
// so a change that would break the contract is refused with a reason and the snapshot stays as it was.
// The reasons are written in the language given last; the default is English.

export type EditResult = { readonly ok: true; readonly snapshot: StoreSnapshot } | { readonly ok: false; readonly reason: string };

export type RemoveResult =
  | { readonly ok: true; readonly snapshot: StoreSnapshot; readonly removedLinks: number }
  | { readonly ok: false; readonly reason: string };

export type Direction = -1 | 1;

const ID_BASE: Record<SectionType, string> = {
  Navbar: "nav",
  HeroBanner: "hero",
  Composition: "design",
  ProductGrid: "products",
  TrustBadges: "trust",
  Footer: "footer",
};

// The types that the editor offers. A composition waits for the deployment with its editor: a deployment from before the
// layers could not show it, so the code that reads them goes out first.
export const OFFERED_SECTION_TYPES: readonly SectionType[] = SECTION_TYPES.filter((type) => type !== "Composition");

// The id of a new block: the type's name, numbered when the name is taken. Ids follow the contract pattern.
export function nextSectionId(type: SectionType, sections: StoreSnapshot["sections"]): string {
  const taken = new Set(sections.map((section) => section.id));
  const base = ID_BASE[type];
  if (!taken.has(base)) return base;
  for (let number = 2; ; number += 1) {
    const id = `${base}-${number}`;
    if (!taken.has(id)) return id;
  }
}

function commit(input: unknown, productIds: readonly string[]): EditResult {
  const checked = validateSnapshot(input, productIds);
  if (checked.ok) return { ok: true, snapshot: checked.data };
  // The contract's own messages are in English only, so the screen says the same thing in both languages.
  return { ok: false, reason: MANUAL_EDITS_COPY.en.notAllowed };
}

function indexOfSection(snapshot: StoreSnapshot, id: string): number {
  return snapshot.sections.findIndex((section) => section.id === id);
}

// Why a block cannot move in this direction, or null when it can.
export function moveBlockedReason(snapshot: StoreSnapshot, id: string, direction: Direction, language: Language = "en"): string | null {
  const copy = MANUAL_EDITS_COPY[language];
  const index = indexOfSection(snapshot, id);
  if (index === -1) return copy.noLongerInStore;
  const section = snapshot.sections[index];
  if (section === undefined) return copy.noLongerInStore;
  if (section.type === "Navbar") return copy.headerFirst;
  if (section.type === "Footer") return copy.footerLast;
  const target = snapshot.sections[index + direction];
  if (target === undefined) return direction < 0 ? copy.alreadyFirst : copy.alreadyLast;
  if (target.type === "Navbar") return copy.headerFirst;
  if (target.type === "Footer") return copy.footerLast;
  return null;
}

export function moveSection(
  snapshot: StoreSnapshot,
  id: string,
  direction: Direction,
  productIds: readonly string[],
  language: Language = "en",
): EditResult {
  const reason = moveBlockedReason(snapshot, id, direction, language);
  if (reason !== null) return { ok: false, reason };
  const index = indexOfSection(snapshot, id);
  const sections = [...snapshot.sections];
  const [moved] = sections.splice(index, 1);
  if (moved === undefined) return { ok: false, reason: MANUAL_EDITS_COPY[language].noLongerInStore };
  sections.splice(index + direction, 0, moved);
  return commit({ ...snapshot, sections }, productIds);
}

// Why a block of this type cannot be added, or null when it can.
export function addBlockedReason(snapshot: StoreSnapshot, type: SectionType, language: Language = "en"): string | null {
  const copy = MANUAL_EDITS_COPY[language];
  if (snapshot.sections.length >= MAX_SECTIONS) return copy.maxSections(MAX_SECTIONS);
  const definition = BLOCK_REGISTRY[type];
  if (!definition.repeatable && snapshot.sections.some((section) => section.type === type)) {
    return copy.alreadyInStore(SECTION_LABELS[language][type]);
  }
  return null;
}

// The first and the last place a section can take: between the Header and the Footer, which never move.
export function movableRange(snapshot: StoreSnapshot): { readonly first: number; readonly last: number } {
  const { sections } = snapshot;
  const first = sections[0]?.type === "Navbar" ? 1 : 0;
  const last = sections.at(-1)?.type === "Footer" ? sections.length - 2 : sections.length - 1;
  return { first, last };
}

// Moves a section straight to a place, as dragging does.
export function moveSectionTo(
  snapshot: StoreSnapshot,
  id: string,
  place: number,
  productIds: readonly string[],
  language: Language = "en",
): EditResult {
  const copy = MANUAL_EDITS_COPY[language];
  const index = indexOfSection(snapshot, id);
  const { first, last } = movableRange(snapshot);
  if (index === -1) return { ok: false, reason: copy.noLongerInStore };
  if (index < first || place < first) return { ok: false, reason: copy.headerFirst };
  if (index > last || place > last) return { ok: false, reason: copy.footerLast };
  const sections = [...snapshot.sections];
  sections.splice(place, 0, ...sections.splice(index, 1));
  return commit({ ...snapshot, sections }, productIds);
}

// Adds a block with the registry's defaults. Navbar goes first, Footer last, other blocks before the Footer.
export function addSection(snapshot: StoreSnapshot, type: SectionType, productIds: readonly string[], language: Language = "en"): EditResult {
  const reason = addBlockedReason(snapshot, type, language);
  if (reason !== null) return { ok: false, reason };
  const id = nextSectionId(type, snapshot.sections);
  const props = BLOCK_REGISTRY[type].createProps(snapshot.language);
  const section: unknown = { id, type, props };
  const footerIndex = snapshot.sections.findIndex((item) => item.type === "Footer");
  const placement = BLOCK_REGISTRY[type].placement;
  let index = snapshot.sections.length;
  if (placement === "first") index = 0;
  else if (placement === "any" && footerIndex !== -1) index = footerIndex;
  const sections: unknown[] = [...snapshot.sections];
  sections.splice(index, 0, section);
  return commit({ ...snapshot, sections }, productIds);
}

// Removes a block. Links that pointed at it are removed from the Navbar and the Footer, and the count is returned
// so the user can be told.
export function removeSection(snapshot: StoreSnapshot, id: string, productIds: readonly string[], language: Language = "en"): RemoveResult {
  const copy = MANUAL_EDITS_COPY[language];
  if (indexOfSection(snapshot, id) === -1) return { ok: false, reason: copy.noLongerInStore };
  if (snapshot.sections.length - 1 < MIN_SECTIONS) return { ok: false, reason: copy.atLeastOne };
  let removedLinks = 0;
  const sections = snapshot.sections
    .filter((section) => section.id !== id)
    .map((section) => {
      if (section.type !== "Navbar" && section.type !== "Footer") return section;
      const links = section.props.links.filter((link) => link.targetSectionId !== id);
      removedLinks += section.props.links.length - links.length;
      return { ...section, props: { ...section.props, links } };
    });
  const result = commit({ ...snapshot, sections }, productIds);
  return result.ok ? { ok: true, snapshot: result.snapshot, removedLinks } : result;
}

// Replaces the props of one block. The type must match the block, so a form for one type cannot write another.
export function setSectionProps(
  snapshot: StoreSnapshot,
  id: string,
  type: SectionType,
  props: unknown,
  productIds: readonly string[],
  language: Language = "en",
): EditResult {
  const copy = MANUAL_EDITS_COPY[language];
  const index = indexOfSection(snapshot, id);
  if (index === -1) return { ok: false, reason: copy.noLongerInStore };
  if (snapshot.sections[index]?.type !== type) return { ok: false, reason: copy.mismatch };
  const sections = snapshot.sections.map((section, position) => (position === index ? { ...section, props } : section));
  return commit({ ...snapshot, sections }, productIds);
}

// Puts a section in the place of the one with the same id.
export function replaceSection(snapshot: StoreSnapshot, next: Section, productIds: readonly string[]): EditResult {
  const sections = snapshot.sections.map((section) => (section.id === next.id ? next : section));
  return commit({ ...snapshot, sections }, productIds);
}

export function setTheme(snapshot: StoreSnapshot, patch: Partial<Theme>, productIds: readonly string[]): EditResult {
  return commit({ ...snapshot, theme: { ...snapshot.theme, ...patch } }, productIds);
}

export function setLanguage(snapshot: StoreSnapshot, language: Language, productIds: readonly string[]): EditResult {
  return commit({ ...snapshot, language }, productIds);
}

// The sections that can be a link target: every block in the store, by id and label.
export function linkTargets(snapshot: StoreSnapshot, language: Language = "en"): readonly { readonly id: string; readonly label: string }[] {
  return snapshot.sections.map((section) => ({ id: section.id, label: SECTION_LABELS[language][section.type] }));
}

const MESSAGE_LIMIT = 120;

// A short note for the version history, written from what changed between two snapshots.
export function summarizeChange(before: StoreSnapshot, after: StoreSnapshot, language: Language = "en"): string {
  const copy = MANUAL_EDITS_COPY[language];
  const names = SECTION_LABELS[language];
  const parts: string[] = [];
  const beforeIds = before.sections.map((section) => section.id);
  const afterIds = after.sections.map((section) => section.id);
  const beforeSet = new Set(beforeIds);
  const afterSet = new Set(afterIds);
  for (const section of after.sections) {
    if (!beforeSet.has(section.id)) parts.push(copy.added(names[section.type].toLowerCase()));
  }
  for (const section of before.sections) {
    if (!afterSet.has(section.id)) parts.push(copy.removed(names[section.type].toLowerCase()));
  }
  const common = afterIds.filter((id) => beforeSet.has(id));
  const beforeCommon = beforeIds.filter((id) => afterSet.has(id));
  if (common.join("\n") !== beforeCommon.join("\n")) parts.push(copy.reordered);
  for (const section of after.sections) {
    const previous = before.sections.find((item) => item.id === section.id);
    if (previous && previous.type === section.type && JSON.stringify(previous.props) !== JSON.stringify(section.props)) {
      parts.push(copy.edited(names[section.type].toLowerCase()));
    }
  }
  if (JSON.stringify(before.theme) !== JSON.stringify(after.theme)) parts.push(copy.design);
  if (before.language !== after.language) parts.push(copy.language);
  const text = parts.length === 0 ? copy.manual : parts.join(", ");
  const sentence = text.charAt(0).toUpperCase() + text.slice(1);
  return sentence.length <= MESSAGE_LIMIT ? sentence : `${sentence.slice(0, MESSAGE_LIMIT - 3)}...`;
}

// A section's text for the list: the first thing the merchant wrote in it.
export function sectionHint(section: StoreSnapshot["sections"][number]): string {
  switch (section.type) {
    case "Navbar":
      return section.props.storeName;
    case "HeroBanner":
      return section.props.headline;
    case "Composition": {
      const texts = section.props.layers.filter((layer) => layer.kind === "text");
      return (texts.find((layer) => layer.style === "heading") ?? texts[0])?.text ?? "";
    }
    case "ProductGrid":
      return section.props.title;
    case "TrustBadges":
      return section.props.badges.map((badge) => badge.text).join(", ");
    case "Footer":
      return section.props.text;
  }
}

// The store name is written into the Navbar as an ordinary edit. Without a Navbar there is nothing to change.
export function setNavbarName(snapshot: StoreSnapshot, name: string, productIds: readonly string[], language: Language = "en"): EditResult {
  const navbar = snapshot.sections.find((section) => section.type === "Navbar");
  if (navbar === undefined || navbar.type !== "Navbar") return { ok: false, reason: MANUAL_EDITS_COPY[language].noHeader };
  return setSectionProps(snapshot, navbar.id, "Navbar", { ...navbar.props, storeName: name }, productIds, language);
}

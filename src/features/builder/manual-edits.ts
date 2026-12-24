import { BLOCK_REGISTRY } from "@/features/blocks/block-registry";
import {
  MAX_SECTIONS,
  MIN_SECTIONS,
  validateSnapshot,
  type Language,
  type SectionType,
  type StoreSnapshot,
  type Theme,
} from "@/contract";

// Every manual edit is a pure function from one snapshot to the next. Each result passes validateSnapshot,
// so a change that would break the contract is refused with a reason and the snapshot stays as it was.

export type EditResult = { readonly ok: true; readonly snapshot: StoreSnapshot } | { readonly ok: false; readonly reason: string };

export type RemoveResult =
  | { readonly ok: true; readonly snapshot: StoreSnapshot; readonly removedLinks: number }
  | { readonly ok: false; readonly reason: string };

export type Direction = -1 | 1;

const ID_BASE: Record<SectionType, string> = {
  Navbar: "nav",
  HeroBanner: "hero",
  ProductGrid: "products",
  TrustBadges: "trust",
  Footer: "footer",
};

const NAVBAR_RULE = "The Navbar always stays first.";
const FOOTER_RULE = "The Footer always stays last.";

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
  return { ok: false, reason: checked.issues[0]?.message ?? "This change is not allowed." };
}

function indexOfSection(snapshot: StoreSnapshot, id: string): number {
  return snapshot.sections.findIndex((section) => section.id === id);
}

// Why a block cannot move in this direction, or null when it can.
export function moveBlockedReason(snapshot: StoreSnapshot, id: string, direction: Direction): string | null {
  const index = indexOfSection(snapshot, id);
  if (index === -1) return "This block is no longer in the store.";
  const section = snapshot.sections[index];
  if (section === undefined) return "This block is no longer in the store.";
  if (section.type === "Navbar") return NAVBAR_RULE;
  if (section.type === "Footer") return FOOTER_RULE;
  const target = snapshot.sections[index + direction];
  if (target === undefined) return direction < 0 ? "This block is already first." : "This block is already last.";
  if (target.type === "Navbar") return NAVBAR_RULE;
  if (target.type === "Footer") return FOOTER_RULE;
  return null;
}

export function moveSection(snapshot: StoreSnapshot, id: string, direction: Direction, productIds: readonly string[]): EditResult {
  const reason = moveBlockedReason(snapshot, id, direction);
  if (reason !== null) return { ok: false, reason };
  const index = indexOfSection(snapshot, id);
  const sections = [...snapshot.sections];
  const [moved] = sections.splice(index, 1);
  if (moved === undefined) return { ok: false, reason: "This block is no longer in the store." };
  sections.splice(index + direction, 0, moved);
  return commit({ ...snapshot, sections }, productIds);
}

// Why a block of this type cannot be added, or null when it can.
export function addBlockedReason(snapshot: StoreSnapshot, type: SectionType): string | null {
  if (snapshot.sections.length >= MAX_SECTIONS) return `A store can have at most ${MAX_SECTIONS} blocks.`;
  const definition = BLOCK_REGISTRY[type];
  if (!definition.repeatable && snapshot.sections.some((section) => section.type === type)) {
    return `${definition.label} is already in the store.`;
  }
  return null;
}

// Adds a block with the registry's defaults. Navbar goes first, Footer last, other blocks before the Footer.
export function addSection(snapshot: StoreSnapshot, type: SectionType, productIds: readonly string[]): EditResult {
  const reason = addBlockedReason(snapshot, type);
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
export function removeSection(snapshot: StoreSnapshot, id: string, productIds: readonly string[]): RemoveResult {
  if (indexOfSection(snapshot, id) === -1) return { ok: false, reason: "This block is no longer in the store." };
  if (snapshot.sections.length - 1 < MIN_SECTIONS) return { ok: false, reason: "A store needs at least one block." };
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
export function setSectionProps(snapshot: StoreSnapshot, id: string, type: SectionType, props: unknown, productIds: readonly string[]): EditResult {
  const index = indexOfSection(snapshot, id);
  if (index === -1) return { ok: false, reason: "This block is no longer in the store." };
  if (snapshot.sections[index]?.type !== type) return { ok: false, reason: "The block does not match its form." };
  const sections = snapshot.sections.map((section, position) => (position === index ? { ...section, props } : section));
  return commit({ ...snapshot, sections }, productIds);
}

export function setTheme(snapshot: StoreSnapshot, patch: Partial<Theme>, productIds: readonly string[]): EditResult {
  return commit({ ...snapshot, theme: { ...snapshot.theme, ...patch } }, productIds);
}

export function setLanguage(snapshot: StoreSnapshot, language: Language, productIds: readonly string[]): EditResult {
  return commit({ ...snapshot, language }, productIds);
}

// The sections that can be a link target: every block in the store, by id and label.
export function linkTargets(snapshot: StoreSnapshot): readonly { readonly id: string; readonly label: string }[] {
  return snapshot.sections.map((section) => ({ id: section.id, label: BLOCK_REGISTRY[section.type].label }));
}

const MESSAGE_LIMIT = 120;

// A short note for the version history, written from what changed between two snapshots.
export function summarizeChange(before: StoreSnapshot, after: StoreSnapshot): string {
  const parts: string[] = [];
  const beforeIds = before.sections.map((section) => section.id);
  const afterIds = after.sections.map((section) => section.id);
  const beforeSet = new Set(beforeIds);
  const afterSet = new Set(afterIds);
  for (const section of after.sections) {
    if (!beforeSet.has(section.id)) parts.push(`Added ${BLOCK_REGISTRY[section.type].label.toLowerCase()}`);
  }
  for (const section of before.sections) {
    if (!afterSet.has(section.id)) parts.push(`Removed ${BLOCK_REGISTRY[section.type].label.toLowerCase()}`);
  }
  const common = afterIds.filter((id) => beforeSet.has(id));
  const beforeCommon = beforeIds.filter((id) => afterSet.has(id));
  if (common.join("\n") !== beforeCommon.join("\n")) parts.push("Reordered sections");
  for (const section of after.sections) {
    const previous = before.sections.find((item) => item.id === section.id);
    if (previous && previous.type === section.type && JSON.stringify(previous.props) !== JSON.stringify(section.props)) {
      parts.push(`Edited ${BLOCK_REGISTRY[section.type].label.toLowerCase()}`);
    }
  }
  if (JSON.stringify(before.theme) !== JSON.stringify(after.theme)) parts.push("Changed the design");
  if (before.language !== after.language) parts.push("Changed the language");
  const text = parts.length === 0 ? "Manual edit" : parts.join(", ");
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
    case "ProductGrid":
      return section.props.title;
    case "TrustBadges":
      return section.props.badges.map((badge) => badge.text).join(", ");
    case "Footer":
      return section.props.text;
  }
}

// The store name is written into the Navbar as an ordinary edit. Without a Navbar there is nothing to change.
export function setNavbarName(snapshot: StoreSnapshot, name: string, productIds: readonly string[]): EditResult {
  const navbar = snapshot.sections.find((section) => section.type === "Navbar");
  if (navbar === undefined || navbar.type !== "Navbar") return { ok: false, reason: "The store has no Navbar." };
  return setSectionProps(snapshot, navbar.id, "Navbar", { ...navbar.props, storeName: name }, productIds);
}

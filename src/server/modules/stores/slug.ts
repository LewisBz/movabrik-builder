import { randomUUID } from "node:crypto";

const MAX_NAME_PART = 40;

// A readable address with a random ending, so two stores can share a name.
export function createSlug(name: string, suffix: string = randomUUID().slice(0, 8)): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_NAME_PART)
    .replace(/-+$/, "");
  return `${base || "store"}-${suffix}`;
}

import { validateSnapshot, type PublishedStore } from "@/contract";

export interface VerifiedStore {
  // The published store again, with its snapshot replaced by the checked copy.
  readonly published: PublishedStore;
  // Identifies this content. The browser compares it with the server's to know whether its copy is different.
  readonly fingerprint: string;
}

// Checks a published store against the contract before anything renders it. Returns null when it is not valid.
export function verifyPublished(published: PublishedStore): VerifiedStore | null {
  const checked = validateSnapshot(
    published.snapshot,
    published.products.map((product) => product.id),
  );
  if (!checked.ok) return null;
  const verified: PublishedStore = { ...published, snapshot: checked.data };
  return { published: verified, fingerprint: fingerprintOf(verified) };
}

// Not a security measure: a 53-bit string hash (cyrb53) of the JSON form, enough to tell two stores apart.
export function fingerprintOf(value: unknown): string {
  const text = JSON.stringify(value);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

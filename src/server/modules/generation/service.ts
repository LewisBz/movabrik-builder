import { createDefaultSnapshot, validateSnapshot, type Product, type StoreSnapshot, type ValidationIssue } from "@/contract";
import type { SnapshotGenerator } from "./generator";

const MAX_ATTEMPTS = 2;

export interface GeneratedDraft {
  readonly snapshot: StoreSnapshot;
  // True when no attempt was valid and the default template was used instead.
  readonly usedFallback: boolean;
}

export interface DraftRequest {
  readonly prompt: string;
  readonly storeName: string;
  readonly products: readonly Product[];
}

// Whatever the generator answers, the result is always a valid store.
export async function generateDraft(generator: SnapshotGenerator, request: DraftRequest): Promise<GeneratedDraft> {
  const productIds = request.products.map((product) => product.id);
  // The generator is not told about the photos of the store yet, so it cannot name one.
  const priced = request.products.filter((product) => product.price > 0);
  let issues: readonly ValidationIssue[] = [];
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const candidate = await generator.generate({ ...request, products: priced, issues });
    const checked = validateSnapshot(candidate, productIds, []);
    if (checked.ok) return { snapshot: checked.data, usedFallback: false };
    issues = checked.issues;
  }
  return { snapshot: createDefaultSnapshot(request.storeName), usedFallback: true };
}

import type { Product, ProposeEditsInput, ValidationIssue } from "@/contract";
import { suggestEdits } from "@/mocks/assistant";
import { generateSnapshot } from "@/mocks/generation";

export interface GenerationRequest {
  readonly prompt: string;
  readonly storeName: string;
  // Only products with a price, because the others cannot be shown.
  readonly products: readonly Product[];
  // What was wrong with the previous attempt. Empty on the first one.
  readonly issues: readonly ValidationIssue[];
}

// Turns a prompt into a store document. The answer is untrusted, whoever gives it: the service validates it.
export interface SnapshotGenerator {
  generate(request: GenerationRequest): Promise<unknown>;
}

// Picks a design from keywords in the prompt, without a model. It serves until the Bedrock generator exists.
export const keywordGenerator: SnapshotGenerator = {
  async generate({ prompt, storeName, products }) {
    return generateSnapshot({ prompt, storeName, products: [...products] });
  },
};

export interface EditRequest extends Omit<ProposeEditsInput, "storeId"> {
  // Only products with a price, because the others cannot be shown.
  readonly products: readonly Product[];
  // What was wrong with the previous attempt. Empty on the first one.
  readonly issues: readonly ValidationIssue[];
}

// Turns a request into changes to a store that exists. The answer is untrusted, as above.
export interface EditAssistant {
  propose(request: EditRequest): Promise<unknown>;
}

// Understands a few requests by their words, without a model.
export const keywordAssistant: EditAssistant = {
  async propose(request) {
    return suggestEdits(request);
  },
};

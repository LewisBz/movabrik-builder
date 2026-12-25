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
  // change: one thing of a store that exists. build: a template that has to become the store of this business.
  readonly task: "change" | "build";
  // Only products with a price, because the others cannot be shown.
  readonly products: readonly Product[];
  // What was wrong with the previous attempt. Empty on the first one.
  readonly issues: readonly ValidationIssue[];
}

// Turns a request into changes to a store that exists. The answer is untrusted, as above.
export interface EditAssistant {
  // Whether each question has a price, so it has to be counted against the limits of the day.
  readonly costsMoney: boolean;
  // Fails when there is no answer, and stops waiting for one when the signal says so.
  propose(request: EditRequest, signal: AbortSignal): Promise<unknown>;
}

// Understands a few requests by their words, without a model.
export const keywordAssistant: EditAssistant = {
  costsMoney: false,
  async propose(request) {
    return suggestEdits(request);
  },
};

import { EditProposalSchema, type ProposedEdits, type StoreEdit, type ValidationIssue } from "@/contract";
import type { EditAssistant, EditRequest } from "./generator";

const MAX_ATTEMPTS = 2;

// Says what is wrong with a list of changes for this store, or null when all of them can be made.
export type EditCheck = (edits: readonly StoreEdit[]) => ValidationIssue | null;

// Only a list that was made on a copy of the store gets out of here. The store is never replaced by a template: when no
// answer can be used, it stays as it is.
export async function proposeEdits(assistant: EditAssistant, request: Omit<EditRequest, "issues">, check: EditCheck): Promise<ProposedEdits> {
  const products = request.products.filter((product) => product.price > 0);
  let issues: readonly ValidationIssue[] = [];
  let reason: string | null = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const answer = EditProposalSchema.safeParse(await assistant.propose({ ...request, products, issues }));
    if (!answer.success) {
      issues = answer.error.issues.map(({ path, message }) => ({ path: path.map(String).join("."), message }));
      continue;
    }
    const problem = check(answer.data.edits);
    if (problem === null) return answer.data;
    issues = [problem];
    reason = problem.message;
  }
  return { edits: [], reply: reason };
}

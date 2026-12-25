import { EditProposalSchema, type ProposedEdits, type Result, type StoreEdit, type ValidationIssue } from "@/contract";
import { fail, ok } from "@/server/shared/result";
import type { EditAssistant, EditRequest } from "./generator";
import { keepOwnName } from "./given-name";

const MAX_ATTEMPTS = 2;
// For both attempts together. Amplify ends a request after 60 seconds, and the answer still has to be checked.
const TIME_LIMIT_MS = 45_000;

// Says what is wrong with a list of changes for this store, or null when all of them can be made.
export type EditCheck = (edits: readonly StoreEdit[]) => ValidationIssue | null;

// Only a list that was made on a copy of the store gets out of here. The store is never replaced by a template: when no
// answer can be used, it stays as it is.
export async function proposeEdits(assistant: EditAssistant, request: Omit<EditRequest, "issues">, check: EditCheck): Promise<Result<ProposedEdits>> {
  const signal = AbortSignal.timeout(TIME_LIMIT_MS);
  const products = request.products.filter((product) => product.price > 0);
  let issues: readonly ValidationIssue[] = [];
  let reason: string | null = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    let proposal: unknown;
    try {
      proposal = await assistant.propose({ ...request, products, issues }, signal);
    } catch (error) {
      console.error("assistant unavailable", { message: error instanceof Error ? error.message : String(error) });
      return fail("AI_UNAVAILABLE");
    }
    const answer = EditProposalSchema.safeParse(proposal);
    if (!answer.success) {
      issues = answer.error.issues.map(({ path, message }) => ({ path: path.map(String).join("."), message }));
      continue;
    }
    const { reply } = answer.data;
    const edits = request.task === "build" ? keepOwnName(answer.data.edits, request.prompt) : answer.data.edits;
    const problem = check(edits);
    if (problem === null) return ok({ reply, edits });
    issues = [problem];
    reason = problem.message;
  }
  return ok({ edits: [], reply: reason });
}

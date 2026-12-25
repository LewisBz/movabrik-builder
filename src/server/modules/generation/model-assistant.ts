import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { generateText, jsonSchema, tool, ToolChoiceViolationError, type LanguageModel } from "ai";
import { FLAT_CHANGES_SCHEMA, toProposal } from "./flat-changes";
import type { EditAssistant } from "./generator";
import { describeRequest, INSTRUCTIONS } from "./instructions";

const TOOL = "propose_changes";
// Twenty changes with long texts fit in less than half of this. It is the most that one answer can cost.
const MAX_OUTPUT_TOKENS = 4_000;

// Asks a language model. The model fills in a form, so it cannot answer with a page or with code. What it writes there
// is still untrusted: the caller validates it.
export function createModelAssistant(model: LanguageModel): EditAssistant {
  return {
    costsMoney: true,
    async propose(request, signal) {
      const start = Date.now();
      const answer = await generateText({
        model,
        instructions: INSTRUCTIONS,
        prompt: describeRequest(request),
        // Without a check of its own: an answer that does not fit goes back to the model with the reasons.
        tools: { [TOOL]: tool({ description: "Proposes changes to the store", inputSchema: jsonSchema(FLAT_CHANGES_SCHEMA) }) },
        toolChoice: { type: "tool", toolName: TOOL },
        // The same request gives the same changes.
        temperature: 0,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        maxRetries: 1,
        abortSignal: signal,
      }).catch((error: unknown) => {
        // The model wrote something else. It gets its second attempt, like after any answer that does not fit.
        if (ToolChoiceViolationError.isInstance(error)) return null;
        throw error;
      });
      if (answer === null) return undefined;
      const { toolCalls, usage, response } = answer;
      // The only record of what the assistant costs. It never has the words of the owner.
      console.info("assistant answered", {
        model: response.modelId,
        milliseconds: Date.now() - start,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
      });
      return toProposal(toolCalls[0]?.input, request.snapshot.sections.map(({ id }) => id));
    },
  };
}

// The model of the Amplify integration, with the permissions of the app instead of a key.
export function bedrockModel({ region, modelId }: { readonly region: string; readonly modelId: string }): LanguageModel {
  return createAmazonBedrock({ region, credentialProvider: fromNodeProviderChain() })(modelId);
}

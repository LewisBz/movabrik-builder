import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Questions to the real model. They need BEDROCK_REGION, BEDROCK_MODEL_ID and AWS credentials, and they cost money.
export default defineConfig({
  resolve: { alias: [{ find: /^@\//, replacement: `${fileURLToPath(new URL("./src", import.meta.url))}/` }] },
  test: { environment: "node", include: ["evals/**/*.eval.ts"], testTimeout: 60_000 },
});

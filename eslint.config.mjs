import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// The boundaries of the modular monolith. Inside the server, dependencies only point one way:
// app routes -> @/server -> gateway (application layer) -> modules -> shared.
const boundary = (patterns) => ({ "no-restricted-imports": ["error", { patterns }] });
const MODULE_INTERNALS = {
  group: ["@/server/modules/*/*"],
  message: "Import a module through its index.",
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/server/**", "src/test/**", "src/app/api/**", "src/app/media/**", "src/features/gateway/server-gateway.ts"],
    rules: boundary([{ group: ["@/server", "@/server/**"], message: "Screens reach the server through the StorefrontGateway." }]),
  },
  { files: ["src/server/**/*.ts"], rules: boundary([MODULE_INTERNALS]) },
  {
    files: ["src/server/modules/**/*.ts"],
    rules: boundary([
      { regex: "^@/server$", message: "Modules do not depend on what uses them." },
      { group: ["@/server/modules/**", "../*/**"], message: "Modules do not know each other. Join them in src/server/gateway." },
      { group: ["@/server/gateway/**", "@/server/index", "@/app/**", "@/features/**", "next/**"], message: "Modules do not depend on what uses them." },
    ]),
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;

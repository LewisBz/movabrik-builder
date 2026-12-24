import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^@\//,
        replacement: `${fileURLToPath(new URL("./src", import.meta.url))}/`,
      },
    ],
  },
  test: {
    projects: [
      {
        extends: true,
        test: { name: "node", environment: "node", include: ["src/{contract,mocks}/**/*.test.ts"] },
      },
      {
        extends: true,
        test: {
          name: "dom",
          environment: "jsdom",
          include: ["src/**/*.test.{ts,tsx}"],
          exclude: ["src/{contract,mocks}/**"],
          setupFiles: ["./src/test/setup.ts"],
          // The first test of a file pays the one-off cost of jsdom, React and the first render of a large screen
          // (about 0.4 s alone), and a busy machine can stretch it past the 5 s default. The waits inside the tests keep
          // their own limits, so a real hang still fails within the wait.
          testTimeout: 15_000,
        },
      },
    ],
  },
});

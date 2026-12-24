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
        test: {
          name: "node",
          environment: "node",
          include: ["src/{contract,mocks,server}/**/*.test.ts"],
          exclude: ["src/**/*.db.test.ts"],
        },
      },
      {
        extends: true,
        // Needs a Postgres server, so it only runs with `npm run test:db`.
        test: {
          name: "database",
          environment: "node",
          include: process.env.TEST_DATABASE_URL ? ["src/server/**/*.db.test.ts"] : [],
          testTimeout: 15_000,
        },
      },
      {
        extends: true,
        test: {
          name: "dom",
          environment: "jsdom",
          include: ["src/**/*.test.{ts,tsx}"],
          exclude: ["src/{contract,mocks,server}/**"],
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

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const APP = join(process.cwd(), "src/app");
const read = (...parts: string[]) => readFileSync(join(APP, ...parts), "utf8");

// A font imported by a file is downloaded first by every page under it, whether the page uses it or not.
describe("the fonts of the app", () => {
  it("are not in the files that public stores share with the app", () => {
    for (const file of ["layout.tsx", "not-found.tsx", "error.tsx", "global-error.tsx", "s/layout.tsx"]) {
      expect([file, /from "\.{1,2}\/(app-)?fonts"/.test(read(file))]).toEqual([file, false]);
    }
  });

  it("are in every group of app pages", () => {
    for (const group of readdirSync(APP).filter((name) => name.startsWith("("))) {
      expect([group, read(group, "layout.tsx").includes("<AppFonts>")]).toEqual([group, true]);
    }
  });
});

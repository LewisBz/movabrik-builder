import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const APP = join(process.cwd(), "src/app");
const read = (...parts: string[]) => readFileSync(join(APP, ...parts), "utf8");
// The groups of pages in English, and the same groups again under src/app/es for Spanish.
const groups = [
  ...readdirSync(APP).filter((name) => name.startsWith("(")),
  ...readdirSync(join(APP, "es")).filter((name) => name.startsWith("(")).map((group) => join("es", group)),
];

// A font imported by a file is downloaded first by every page under it, whether the page uses it or not.
describe("the fonts of the app", () => {
  it("are not in the files that public stores share with the app", () => {
    for (const file of ["layout.tsx", "not-found.tsx", "error.tsx", "global-error.tsx", "s/layout.tsx"]) {
      expect([file, /from "\.{1,2}\/(app-)?fonts"/.test(read(file))]).toEqual([file, false]);
    }
  });

  it.each(groups)("are in every group of app pages, %s included", (group) => {
    expect([group, read(group, "layout.tsx").includes("<AppFonts>")]).toEqual([group, true]);
  });
});

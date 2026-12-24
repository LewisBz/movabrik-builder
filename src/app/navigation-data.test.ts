import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const APP = join(process.cwd(), "src/app");
const groups = readdirSync(APP).filter((name) => name.startsWith("("));

// Amplify Hosting serves a page without a revalidation time as one HTML file, also when a link asks for its
// navigation data, and then every link loads the whole document again. With a time, the app answers both.
// The files are read as text because the value must be written out in each layout for Next.js to see it.
describe("pages reached by a link", () => {
  it.each(groups)("the pages of %s have a revalidation time", (group) => {
    const layout = readFileSync(join(APP, group, "layout.tsx"), "utf8");
    expect(layout).toMatch(/^export const revalidate = [1-9]\d*;$/m);
  });
});

import { describe, expect, it } from "vitest";
import { createDefaultSnapshot, type StoreRevision } from "@/contract";
import { buildVersionRows, groupRowsByDay } from "./revision-rows";

const snapshot = createDefaultSnapshot("Casa Luna");

function revision(id: string, createdAt: string, extra: Partial<StoreRevision> = {}): StoreRevision {
  return {
    id,
    storeId: "store-1",
    parentRevId: null,
    authorType: "AI",
    message: `Message ${id}`,
    diffSummary: `Summary ${id}`,
    snapshot,
    createdAt,
    ...extra,
  };
}

const NOW = new Date("2026-12-24T15:00:00.000Z");

describe("buildVersionRows", () => {
  it("lists the newest version first, whatever order the gateway answered in", () => {
    const rows = buildVersionRows({
      revisions: [revision("a", "2026-12-24T10:00:00.000Z"), revision("c", "2026-12-24T12:00:00.000Z"), revision("b", "2026-12-24T11:00:00.000Z")],
      draftRevId: "a",
      publishedRevId: null,
      productIds: [],
    });
    expect(rows.map((row) => row.id)).toEqual(["c", "b", "a"]);
  });

  it("marks the draft and the published version, which can be the same row", () => {
    const rows = buildVersionRows({
      revisions: [revision("a", "2026-12-24T10:00:00.000Z"), revision("b", "2026-12-24T11:00:00.000Z")],
      draftRevId: "b",
      publishedRevId: "b",
      productIds: [],
    });
    expect(rows[0]).toMatchObject({ id: "b", isDraft: true, isPublished: true });
    expect(rows[1]).toMatchObject({ id: "a", isDraft: false, isPublished: false });
  });

  it("keeps the author type and the texts the contract gives", () => {
    const [row] = buildVersionRows({
      revisions: [revision("a", "2026-12-24T10:00:00.000Z", { authorType: "MANUAL", message: "Saved note", diffSummary: "Edited 1 section" })],
      draftRevId: "a",
      publishedRevId: null,
      productIds: [],
    });
    expect(row).toMatchObject({ authorType: "MANUAL", message: "Saved note", summary: "Edited 1 section" });
    expect(row?.problem).toBeNull();
  });

  it("flags a version that features a product no longer in the catalogue, and can still show it", () => {
    const withProduct = {
      ...snapshot,
      sections: snapshot.sections.map((section) =>
        section.type === "ProductGrid" ? { ...section, props: { ...section.props, featuredProductIds: ["gone-1"] } } : section,
      ),
    };
    const rows = buildVersionRows({
      revisions: [revision("a", "2026-12-24T10:00:00.000Z", { snapshot: withProduct })],
      draftRevId: "a",
      publishedRevId: null,
      productIds: ["p-1"],
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.snapshot).toEqual(withProduct);
    expect(rows[0]?.problem).toMatch(/no longer in your catalogue/);
  });

  it("shows the valid sections of a version that is partly invalid, and nothing of an unusable one", () => {
    const partly = { ...snapshot, sections: [...snapshot.sections.slice(0, 2), { type: "Unknown" }, ...snapshot.sections.slice(2)] };
    const rows = buildVersionRows({
      revisions: [
        revision("partly", "2026-12-24T11:00:00.000Z", { snapshot: partly as never }),
        revision("unusable", "2026-12-24T10:00:00.000Z", { snapshot: { ...snapshot, sections: [] } }),
      ],
      draftRevId: "partly",
      publishedRevId: null,
      productIds: [],
    });
    expect(rows[0]?.snapshot).toEqual(snapshot);
    expect(rows[0]?.problem).toMatch(/left out/);
    expect(rows[1]?.snapshot).toBeNull();
    expect(rows[1]?.problem).toMatch(/not preview or restore/);
  });

  it("gives a usable snapshot when the version passes validation", () => {
    const [row] = buildVersionRows({
      revisions: [revision("a", "2026-12-24T10:00:00.000Z")],
      draftRevId: "a",
      publishedRevId: null,
      productIds: [],
    });
    expect(row?.snapshot).toEqual(snapshot);
  });

  it("stays fast with 100 versions", () => {
    const many = Array.from({ length: 100 }, (_, index) =>
      revision(`r-${index}`, new Date(Date.UTC(2026, 11, 1, 0, index)).toISOString()),
    );
    const started = performance.now();
    const rows = buildVersionRows({ revisions: many, draftRevId: "r-99", publishedRevId: null, productIds: [] });
    expect(rows).toHaveLength(100);
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe("groupRowsByDay", () => {
  it("groups rows under Today and Yesterday, then by date", () => {
    const rows = buildVersionRows({
      revisions: [
        revision("today", "2026-12-24T09:00:00.000Z"),
        revision("yesterday", "2026-12-23T09:00:00.000Z"),
        revision("older", "2026-12-20T09:00:00.000Z"),
      ],
      draftRevId: "today",
      publishedRevId: null,
      productIds: [],
    });
    const groups = groupRowsByDay(rows, NOW, "en-US");
    expect(groups.map((group) => group.label)).toEqual(["Today", "Yesterday", expect.stringContaining("2026")]);
    expect(groups.map((group) => group.rows.map((row) => row.id))).toEqual([["today"], ["yesterday"], ["older"]]);
  });
});

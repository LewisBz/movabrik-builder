import { describe, expect, it } from "vitest";
import { publishAction } from "./publish-state";

const base = { publishedRevId: null as string | null, draftRevId: "r-2", dirty: false, busy: false };

describe("publishAction", () => {
  it("asks for the first publication details when the store was never published", () => {
    expect(publishAction(base)).toEqual({ kind: "first" });
  });

  it("publishes in one click when the draft differs from the published version", () => {
    expect(publishAction({ ...base, publishedRevId: "r-1" })).toEqual({ kind: "publish" });
  });

  it("publishes when there are unsaved changes, even if the draft is the published one", () => {
    expect(publishAction({ ...base, publishedRevId: "r-2", dirty: true })).toEqual({ kind: "publish" });
  });

  it("shows a quiet published state when the draft is the published version", () => {
    expect(publishAction({ ...base, publishedRevId: "r-2" })).toEqual({ kind: "published" });
  });

  it("is busy while a publish, restore or build runs", () => {
    expect(publishAction({ ...base, publishedRevId: "r-1", busy: true })).toEqual({ kind: "busy" });
  });
});

import { describe, expect, it } from "vitest";
import type { Store } from "@/contract";
import { toPublicStore } from "./load-draft";

describe("toPublicStore", () => {
  it("keeps only the fields a visitor may see", () => {
    const store: Store = {
      id: "store-1",
      slug: "casa-luna",
      name: "Casa Luna",
      currency: "COP",
      whatsappPhone: "573001112233",
      draftRevId: "rev-1",
      publishedRevId: null,
    };

    expect(toPublicStore(store)).toEqual({
      slug: "casa-luna",
      name: "Casa Luna",
      currency: "COP",
      whatsappPhone: "573001112233",
    });
  });
});

import { describe, expect, it } from "vitest";
import { createDefaultSnapshot } from "./default-template";
import { ERROR_CODES } from "./gateway";
import { formatMoney, marginRatio, MINOR_UNIT_DIGITS, profit } from "./money";
import { summarizeDiff } from "./diff";
import type { StoreSnapshot } from "./index";

describe("money", () => {
  it("computes profit as price minus cost", () => {
    expect(profit(189000, 92000)).toBe(97000);
    expect(profit(1000, 1500)).toBe(-500);
  });

  it("computes margin as profit divided by price, and 0 when price is 0", () => {
    expect(marginRatio(1000, 250)).toBeCloseTo(0.75, 10);
    expect(marginRatio(0, 0)).toBe(0);
    expect(marginRatio(0, 500)).toBe(0);
    expect(marginRatio(1000, 1200)).toBeCloseTo(-0.2, 10);
  });

  it("fixes the minor-unit digits of every currency", () => {
    expect(MINOR_UNIT_DIGITS).toEqual({ COP: 0, CLP: 0, MXN: 2, PEN: 2, USD: 2 });
  });

  it.each([
    [189000, "COP", "189,000"],
    [4990, "CLP", "4,990"],
    [12345, "MXN", "123.45"],
    [12345, "PEN", "123.45"],
    [12345, "USD", "123.45"],
    [0, "USD", "0.00"],
  ] as const)("formats %i minor units of %s as %s", (amount, currency, digits) => {
    expect(formatMoney(amount, currency, "en-US").replace(/[^0-9.,]/g, "")).toBe(digits);
  });
});

function snapshot(mutate?: (value: StoreSnapshot) => void): StoreSnapshot {
  const value = createDefaultSnapshot("Casa Prueba");
  mutate?.(value);
  return value;
}

describe("summarizeDiff", () => {
  it("describes a first version as created", () => {
    expect(summarizeDiff(null, snapshot())).toBe("Created · 5 sections");
  });

  it("reports no changes for identical snapshots", () => {
    expect(summarizeDiff(snapshot(), snapshot())).toBe("No changes");
  });

  it("reports a theme change", () => {
    const next = snapshot((value) => {
      value.theme.paletteId = "midnight-gold";
    });
    expect(summarizeDiff(snapshot(), next)).toBe("Theme updated");
  });

  it("reports added and removed sections with singular and plural forms", () => {
    const extra = { id: "trust-2", type: "TrustBadges" as const, props: { badges: [{ icon: "secure" as const, text: "Secure" }, { icon: "returns" as const, text: "Returns" }] } };
    expect(summarizeDiff(snapshot(), snapshot((value) => value.sections.splice(3, 0, extra)))).toBe("+1 section");
    expect(summarizeDiff(snapshot((value) => value.sections.splice(3, 0, extra)), snapshot())).toBe("-1 section");

    const twoExtra = snapshot((value) => value.sections.splice(3, 0, extra, { ...extra, id: "trust-3" }));
    expect(summarizeDiff(snapshot(), twoExtra)).toBe("+2 sections");
  });

  it("reports a reordering", () => {
    const next = snapshot((value) => {
      const [hero, grid] = [value.sections[1], value.sections[2]];
      if (hero && grid) {
        value.sections[1] = grid;
        value.sections[2] = hero;
      }
    });
    expect(summarizeDiff(snapshot(), next)).toBe("Sections reordered");
  });

  it("reports edited sections", () => {
    const next = snapshot((value) => {
      const hero = value.sections[1];
      if (hero?.type === "HeroBanner") hero.props.headline = "A new headline";
    });
    expect(summarizeDiff(snapshot(), next)).toBe("Edited 1 section");
  });

  it("joins parts with a middle dot", () => {
    const next = snapshot((value) => {
      value.theme.radius = "lg";
      value.sections.splice(3, 0, {
        id: "trust-2",
        type: "TrustBadges",
        props: { badges: [{ icon: "secure", text: "Secure" }, { icon: "returns", text: "Returns" }] },
      });
    });
    expect(summarizeDiff(snapshot(), next)).toBe("Theme updated · +1 section");
  });

  it("ignores key order inside props", () => {
    const reordered = snapshot((value) => {
      const hero = value.sections[1];
      if (hero?.type === "HeroBanner") {
        hero.props = { alignment: hero.props.alignment, assetId: hero.props.assetId, ctaText: hero.props.ctaText, subheadline: hero.props.subheadline, headline: hero.props.headline };
      }
    });
    expect(summarizeDiff(snapshot(), reordered)).toBe("No changes");
  });
});

describe("gateway error codes", () => {
  it("are the documented error codes", () => {
    expect([...ERROR_CODES]).toEqual([
      "UNAUTHENTICATED",
      "NOT_FOUND",
      "VALIDATION",
      "CONFLICT",
      "RATE_LIMITED",
      "AI_UNAVAILABLE",
      "NETWORK",
      "UNKNOWN",
    ]);
  });
});

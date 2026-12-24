import { describe, expect, it } from "vitest";
import { relativeTime } from "./relative-time";

const NOW = Date.parse("2026-12-24T15:00:00.000Z");

describe("relativeTime", () => {
  it("says just now for the first minute", () => {
    expect(relativeTime(NOW - 20_000, NOW, "en-US")).toBe("just now");
  });

  it("counts minutes and hours in plain words", () => {
    expect(relativeTime(NOW - 5 * 60_000, NOW, "en-US")).toBe("5 minutes ago");
    expect(relativeTime(NOW - 3 * 3_600_000, NOW, "en-US")).toBe("3 hours ago");
  });

  it("falls back to the date after a week", () => {
    expect(relativeTime(NOW - 20 * 86_400_000, NOW, "en-US")).toMatch(/2026/);
  });
});

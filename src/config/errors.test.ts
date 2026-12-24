import { describe, expect, it } from "vitest";
import { ERROR_CODES } from "@/contract";
import { describeError } from "./errors";

describe("describeError", () => {
  it.each(ERROR_CODES)("gives a title and an action sentence for %s", (code) => {
    const copy = describeError({ code });

    expect(copy.title.length).toBeGreaterThan(0);
    expect(copy.action).toMatch(/[.!]$/);
  });

  it("tells the visitor how many minutes to wait when rate limited", () => {
    expect(describeError({ code: "RATE_LIMITED", retryAfter: 150 }).action).toContain("3 minutes");
  });

  it("uses the singular for one minute and rounds partial minutes up", () => {
    expect(describeError({ code: "RATE_LIMITED", retryAfter: 30 }).action).toContain("1 minute");
    expect(describeError({ code: "RATE_LIMITED", retryAfter: 61 }).action).toContain("2 minutes");
  });

  it("falls back to a general wait when rate limited without a retry time", () => {
    expect(describeError({ code: "RATE_LIMITED" }).action).toContain("a few minutes");
  });
});

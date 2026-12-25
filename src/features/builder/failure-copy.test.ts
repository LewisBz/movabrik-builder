import { describe, expect, it } from "vitest";
import type { ErrorCode } from "@/contract";
import type { GenerationFailure } from "./editor-state";
import { describeFailure, formatCountdown, secondsUntil } from "./failure-copy";

const gateway = (code: ErrorCode): GenerationFailure => ({ kind: "gateway", error: { code } });

describe("describeFailure", () => {
  it("maps every error code to a title, a sentence and one action", () => {
    expect(describeFailure(gateway("AI_UNAVAILABLE"))).toMatchObject({ title: "The assistant is unavailable", action: "retry" });
    expect(describeFailure(gateway("NETWORK"))).toMatchObject({ title: "You appear to be offline", action: "retry" });
    expect(describeFailure(gateway("UNAUTHENTICATED"))).toMatchObject({ action: "sign-in" });
    expect(describeFailure(gateway("CONFLICT"))).toMatchObject({ action: "load-latest" });
    expect(describeFailure(gateway("VALIDATION"))).toMatchObject({ action: "retry" });
    expect(describeFailure(gateway("NOT_FOUND"))).toMatchObject({ action: "retry" });
    expect(describeFailure(gateway("UNKNOWN"))).toMatchObject({ title: "Something went wrong", action: "retry" });
  });

  it("says the text is kept wherever the typed request is at risk", () => {
    for (const code of ["AI_UNAVAILABLE", "NETWORK", "UNAUTHENTICATED", "CONFLICT", "RATE_LIMITED"] as const) {
      expect(describeFailure(gateway(code), 30).text).toMatch(/kept|stays in the box/);
    }
  });

  it("shows the countdown while waiting and a ready state once the wait is over", () => {
    expect(describeFailure(gateway("RATE_LIMITED"), 249)).toEqual({
      title: "You have reached the request limit",
      text: "You can send another request in 4:09. Your text is kept.",
      action: "wait",
    });
    expect(describeFailure(gateway("RATE_LIMITED"), 0)).toMatchObject({ title: "You can send another request now", action: "retry" });
  });

  it("explains an output that did not pass the checks, and keeps the store on screen", () => {
    expect(describeFailure({ kind: "invalid-output" })).toEqual({
      title: "The new store did not pass our checks",
      text: "Your store is still the one you had. Try again, or describe what you sell in other words.",
      action: "retry",
    });
  });
});

describe("countdown helpers", () => {
  it("formats minutes and seconds", () => {
    expect(formatCountdown(0)).toBe("0:00");
    expect(formatCountdown(9)).toBe("0:09");
    expect(formatCountdown(3599)).toBe("59:59");
    expect(formatCountdown(60.2)).toBe("1:01");
    expect(formatCountdown(3600)).toBe("1:00:00");
    expect(formatCountdown(23 * 3600 + 4 * 60 + 9)).toBe("23:04:09");
  });

  it("counts whole seconds up to a retry time and never goes below zero", () => {
    expect(secondsUntil(null, 0)).toBe(0);
    expect(secondsUntil(10_000, 0)).toBe(10);
    expect(secondsUntil(10_000, 9_500)).toBe(1);
    expect(secondsUntil(10_000, 20_000)).toBe(0);
  });
});

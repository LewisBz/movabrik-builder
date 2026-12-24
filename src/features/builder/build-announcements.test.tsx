import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BuildFailure } from "./build-failure";
import { BuildTimer } from "./build-progress";

// Both count seconds on screen. A screen reader is told once that something is waiting, not once a second.
describe("counting seconds", () => {
  it("keeps the build timer out of the announcements", () => {
    render(<BuildTimer />);

    expect(screen.getByRole("status")).toHaveTextContent(/^Building your store$/);
    expect(screen.getByText("0").closest("[aria-hidden=true]")).not.toBeNull();
  });

  it("says the rate limit once and counts down silently", () => {
    render(
      <BuildFailure
        failure={{ kind: "gateway", error: { code: "RATE_LIMITED", retryAfter: 90 } }}
        secondsLeft={90}
        onRetry={() => undefined}
        onLoadLatest={() => undefined}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("1:30");
    expect(screen.getByText(/1:30/)).toHaveAttribute("aria-live", "off");
  });
});

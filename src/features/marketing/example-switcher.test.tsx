import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExampleSwitcher } from "./example-switcher";

const EXAMPLES = [
  { key: "one", label: "First", request: "The first request.", preview: <p>first store</p> },
  { key: "two", label: "Second", request: "The second request.", preview: <p>second store</p> },
];

function preferences(reduced: boolean) {
  vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
}

describe("ExampleSwitcher", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("shows the request text first and changes the store right after", () => {
    preferences(false);
    vi.useFakeTimers();
    render(<ExampleSwitcher intro={null} examples={EXAMPLES} />);

    fireEvent.click(screen.getByRole("button", { name: "Second" }));

    expect(screen.getByTestId("current-request")).toHaveTextContent("The second request.");
    expect(screen.getByText("first store")).toBeInTheDocument();

    act(() => void vi.advanceTimersByTime(200));

    expect(screen.getByText("second store")).toBeInTheDocument();
    expect(screen.queryByText("first store")).not.toBeInTheDocument();
  });

  it("changes both at once with reduced motion", () => {
    preferences(true);
    render(<ExampleSwitcher intro={null} examples={EXAMPLES} />);

    fireEvent.click(screen.getByRole("button", { name: "Second" }));

    expect(screen.getByText("second store")).toBeInTheDocument();
  });
});

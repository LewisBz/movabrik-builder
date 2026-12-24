import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DisclosureMenu } from "./disclosure-menu";

function setup() {
  render(
    <>
      <DisclosureMenu label="Menu">
        <nav aria-label="Store navigation">
          <a href="#products">Products</a>
          <a href="#trust">Why us</a>
        </nav>
      </DisclosureMenu>
      <p>Outside</p>
    </>,
  );
  const summary = screen.getByText("Menu").closest("summary");
  if (!summary) throw new Error("summary missing");
  return summary;
}

function details(summary: HTMLElement): HTMLDetailsElement {
  const element = summary.closest("details");
  if (!element) throw new Error("summary is not inside details");
  return element;
}

describe("DisclosureMenu", () => {
  it("starts closed and opens from its summary", () => {
    const summary = setup();
    expect(details(summary).open).toBe(false);
    fireEvent.click(summary);
    expect(details(summary).open).toBe(true);
  });

  it("closes on Escape and returns focus to the summary", () => {
    const summary = setup();
    fireEvent.click(summary);
    summary.focus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(details(summary).open).toBe(false);
    expect(document.activeElement).toBe(summary);
  });

  it("closes when the pointer goes down outside the menu", () => {
    const summary = setup();
    fireEvent.click(summary);
    fireEvent.pointerDown(screen.getByText("Outside"));
    expect(details(summary).open).toBe(false);
  });

  it("stays open when the pointer goes down inside the menu", () => {
    const summary = setup();
    fireEvent.click(summary);
    fireEvent.pointerDown(screen.getByText("Why us"));
    expect(details(summary).open).toBe(true);
  });

  it("closes when a link is chosen", () => {
    const summary = setup();
    fireEvent.click(summary);
    fireEvent.click(screen.getByText("Products"));
    expect(details(summary).open).toBe(false);
  });
});

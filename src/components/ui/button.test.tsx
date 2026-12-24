import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button, ButtonLink } from "./index";

describe("Button", () => {
  it("calls onClick when pressed", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();

    render(<Button onClick={onClick}>Save store</Button>);
    await user.click(screen.getByRole("button", { name: "Save store" }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("forwards its ref to the button element", () => {
    const ref = createRef<HTMLButtonElement>();

    render(<Button ref={ref}>Save</Button>);

    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
  });

  it("keeps its label in place and announces the loading state", () => {
    render(<Button loading>Publish</Button>);

    const button = screen.getByRole("button", { name: /Publish/ });
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
  });

  it("ignores repeated clicks while loading", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();

    render(
      <Button loading onClick={onClick}>
        Publish
      </Button>,
    );
    await user.dblClick(screen.getByRole("button", { name: /Publish/ }));

    expect(onClick).not.toHaveBeenCalled();
  });

  it("does not call onClick when disabled", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();

    render(
      <Button disabled onClick={onClick}>
        Publish
      </Button>,
    );
    await user.click(screen.getByRole("button", { name: "Publish" }));

    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("ButtonLink", () => {
  it("renders a link that shares the button styles", () => {
    render(<ButtonLink href="/">Back to home</ButtonLink>);

    const link = screen.getByRole("link", { name: "Back to home" });
    expect(link).toHaveAttribute("href", "/");
    expect(link.className).toContain("bg-ink");
  });
});
